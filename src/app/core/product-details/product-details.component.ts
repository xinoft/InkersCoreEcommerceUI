import { ProductActivityService } from '../../shared/services/product-activity.service';
import { variantChoices } from './variant-selection';
import { productSpecifications } from './product-specifications';
import { Component, ChangeDetectionStrategy, computed, inject, signal, afterRenderEffect, DestroyRef, ElementRef } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { offerCountdown } from './offer-countdown';
import { toSignal } from '@angular/core/rxjs-interop';
import { concat, timer, catchError, combineLatest, distinctUntilChanged, map, Observable, of, interval, startWith, Subject, switchMap, tap } from 'rxjs';
import { EcommerceProductsService } from '../../shared/services/ecommerce-products.service';
import { RecentlyViewedService } from '../../shared/services/recently-viewed.service';
import { StorefrontProduct, StorefrontProductFile, ProductVariant } from '../../shared/models/storefront-product';
import { TemplateRuntimeService } from '../../shared/services/template-runtime.service';
import { TemplatePage } from '../template-page';

type DetailState = {product:StorefrontProduct|null;message:string;loading:boolean};

/** Displays one live product using the existing storefront header, cart and wishlist controls. */
@Component({selector:'app-product-details',standalone:false,templateUrl:'./product-details.component.html',
  styleUrl:'./product-details.component.css',changeDetection:ChangeDetectionStrategy.OnPush})
export class ProductDetailsComponent extends TemplatePage {
  readonly reviewSummary = signal<{enabled:boolean|null;count:number;average:number}>({enabled:null,count:0,average:0});
  private readonly products = inject(EcommerceProductsService);
  private readonly recentViews = inject(RecentlyViewedService);
  private lastViewedProductId: number | null = null;
  private readonly refresh = new Subject<void>();
  private readonly now = signal(Date.now());
  private refreshedDeadline = '';
  readonly offerTimer = computed(() => offerCountdown(this.state().product?.scheduledOfferEndsAt,this.now()));
  private readonly selectedUrl = signal('');
  private readonly failedUrls = signal<ReadonlySet<string>>(new Set());
  private readonly activityApi=inject(ProductActivityService);
  private readonly activityProduct=new Subject<number>();
  /** Tracks each product navigation once; offer refreshes do not create extra views. */
  readonly activity=toSignal(this.activityProduct.pipe(distinctUntilChanged(),switchMap(id=>id>0 ? concat(this.activityApi.open(id),timer(60000,60000).pipe(switchMap(()=>this.activityApi.read(id)))).pipe(startWith(null)) : of(null))),{initialValue:null});
  readonly state = toSignal(combineLatest([
    inject(ActivatedRoute).queryParamMap.pipe(map(params => params.get('productId')),distinctUntilChanged()),
    this.refresh.pipe(startWith(undefined)),
  ]).pipe(switchMap(([value]) => this.load(value))),{initialValue:{product:null,message:'Loading product…',loading:true} as DetailState});
  readonly media = computed(() => (this.state().product?.files || []).filter(file => this.supported(file) && !this.failedUrls().has(file.url))
    .sort((a,b) => Number(b.isDefault)-Number(a.isDefault) || a.id-b.id));
  readonly selectedMedia = computed(() => this.media().find(file => file.url === this.selectedUrl()) || this.media()[0] || null);
  readonly specifications = computed(() => productSpecifications(this.state().product));
  /** Calculates savings from the effective offer price, including active dated offers. */
  readonly discountLabel = computed(() => {
    const product = this.state().product;
    const regular = product?.price;
    const current = product?.currentPrice;
    if (regular == null || current == null || !Number.isFinite(regular) || !Number.isFinite(current) || regular <= 0 || current < 0 || current >= regular) return null;
    const percent = (regular - current) / regular * 100;
    return percent < 1 ? 'Save <1%' : 'Save ' + Math.round(percent) + '%';
  });
  /** Lists actual family attributes, preferring a variant matching the other current attribute. */
  variantOptions(attribute:'colour'|'size'): ProductVariant[] {
    const product = this.state().product;
    if (!product) return [];
    return variantChoices(product,product.variants || [],attribute);
  }
  /** Lists every custom attribute represented by the current active linked family. */
  customAttributeGroups() {
    const product=this.state().product;
    const all=[...(product?.customAttributes || []),...(product?.variants || []).flatMap(x=>x.customAttributes || [])];
    return all.filter((x,i)=>all.findIndex(y=>y.attributeId===x.attributeId)===i);
  }
  /** Targets an actual linked product while retaining other selections where possible. */
  customAttributeOptions(id:number):ProductVariant[] {
    const product=this.state().product;
    return product ? variantChoices(product,product.variants || [],'attribute:'+id) : [];
  }
  /** Resolves the exact saved label for one product's custom attribute. */
  customAttributeValue(product:ProductVariant,id:number):string {
    return product.customAttributes?.find(x=>x.attributeId===id)?.value || '';
  }
  /** Marks a saved custom value selected even when several family members share it. */
  customAttributeSelected(choice:ProductVariant,id:number):boolean {
    const current=this.state().product?.customAttributes?.find(x=>x.attributeId===id);
    return !!current && current.valueId===choice.customAttributes?.find(x=>x.attributeId===id)?.valueId;
  }

  protected override readonly pageTitle = 'Product Details';

  /** Initializes the original theme widgets after asynchronous product content is rendered. */
  constructor() {
    super();
    interval(1000).pipe(takeUntilDestroyed()).subscribe(() => this.tickOffer());
    const runtime = inject(TemplateRuntimeService);
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterRenderEffect(() => this.leaveDisabledReviews(host));
    let alive = true;
    inject(DestroyRef).onDestroy(() => { alive = false; });
    afterRenderEffect(() => {
      const product = this.state().product;
      if (!product) return;
      void runtime.load().then(() => {
        if (alive && this.state().product?.id === product.id) runtime.mount(host);
      });
    });
  }

  /** Returns to the description if a reload disables the currently open review tab. */
  private leaveDisabledReviews(host: HTMLElement): void {
    if (this.reviewSummary().enabled !== false) return;
    const pane = host.querySelector('#rbt-reviews.active');
    if (!pane) return;
    pane.classList.remove('active', 'show');
    host.querySelector<HTMLAnchorElement>('#rbt-description-tab')?.click();
  }

  /** Updates the timer and reloads effective pricing once when the active offer expires. */
  private tickOffer(): void {
    const now = Date.now(); this.now.set(now);
    const deadline = this.state().product?.scheduledOfferEndsAt;
    if (!deadline || !Number.isFinite(Date.parse(deadline)) || Date.parse(deadline) > now || this.refreshedDeadline === deadline) return;
    this.refreshedDeadline = deadline;
    this.retry();
  }

  /** Rejects malformed links and cancels obsolete detail requests through switchMap. */
  private load(value:string|null): Observable<DetailState> {
    this.reviewSummary.set({enabled:null,count:0,average:0});
    this.selectedUrl.set(''); this.failedUrls.set(new Set());
    const id = Number(value);
    this.activityProduct.next(value && /^\d+$/.test(value) && Number.isSafeInteger(id) && id>0 ? id : 0);
    if (!value || !/^\d+$/.test(value) || !Number.isSafeInteger(id) || id <= 0)
      return of({product:null,message:'Select a product from the product listing.',loading:false});
    return this.products.get(id).pipe(
      tap(product => this.recordView(product.id)),
      map(product => ({product,message:'',loading:false})),
      catchError((error:HttpErrorResponse) => of({product:null,message:this.errorMessage(error),loading:false})),
      startWith({product:null,message:'Loading product…',loading:true}),
    );
  }
  /** Records only successful navigations, never automatic offer-price refreshes. */
  private recordView(id: number): void {
    if (this.lastViewedProductId === id) return;
    this.lastViewedProductId = id;
    this.recentViews.record(id);
  }
  /** Distinguishes unavailable products from transient loading failures. */
  private errorMessage(error:HttpErrorResponse): string {
    return error.status === 404 ? 'This product is no longer available.' : 'Unable to load this product. Please try again.';
  }
  /** Supports uploaded image/video media without substituting unrelated demo products. */
  private supported(file:StorefrontProductFile): boolean {
    return !!file.url && (file.contentType.startsWith('image/') || file.contentType.startsWith('video/'));
  }
  /** Changes the active gallery item without navigating away from the product. */
  selectMedia(file:StorefrontProductFile): void { this.selectedUrl.set(file.url); }
  /** Removes failed media and lets the gallery select the next available upload. */
  mediaFailed(file:StorefrontProductFile): void { this.failedUrls.update(values => new Set([...values,file.url])); }
  /** Retries the same product after a transient API or media failure. */
  retry(): void { this.refresh.next(); }
}
