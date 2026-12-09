import { afterRenderEffect, ChangeDetectionStrategy, Component, ElementRef, inject, computed, signal, viewChild } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, ParamMap } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { BehaviorSubject, Subject, catchError, combineLatest, distinctUntilChanged, map, of, Observable, startWith, switchMap } from 'rxjs';
import { CATALOG_PAGE_SIZES, DEFAULT_CATALOG_PAGE_SIZE, EcommerceProductsService } from '../services/ecommerce-products.service';
import { StorefrontProductList } from '../models/storefront-product';
import { cataloguePriceOptions } from '../models/catalogue-price-filter';

import { EcommerceCategoriesService } from '../services/ecommerce-categories.service';
import { StorefrontCategory } from '../models/storefront-category';

interface CatalogFilters { minPrice:string|null; maxPrice:string|null; priceRanges:string|null; tags:string|null; sort:string; search?:string; }
interface CatalogQuery { category:string|null; colours:string|null; filters:CatalogFilters; }
type CatalogState = { status: 'loading' | 'ready' | 'error'; result?: StorefrontProductList; message?: string };

@Component({
  selector: 'app-product-catalog', standalone: false,
  templateUrl: './product-catalog.component.html', styleUrl: './product-catalog.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductCatalogComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly products = inject(EcommerceProductsService);
  private readonly refresh = new Subject<void>();
  readonly categories = inject(EcommerceCategoriesService);
  private readonly router = inject(Router);
  readonly selectedCategory = toSignal(this.route.queryParamMap.pipe(map(params => params.has('categoryId') ? Number(params.get('categoryId')) : null)), { initialValue: null });
  readonly categoryOptions = computed(() => {
    const result: { id: number; name: string; depth: number }[] = [];
    const visit = (nodes: readonly StorefrontCategory[], depth: number) => {
      for (const node of nodes) { result.push({ id: node.id, name: node.name, depth }); visit(node.children, depth + 1); }
    };
    visit(this.categories.categories(), 0);
    return result;
  });
  private readonly catalogSidebar = viewChild<ElementRef<HTMLElement>>('catalogSidebar');
  private readonly catalogResults = viewChild<ElementRef<HTMLElement>>('catalogResults');
  private readonly pageScrollPending = signal(false);

  constructor() {
    this.categories.load();
    afterRenderEffect(()=>this.restoreResultsPosition());
    afterRenderEffect(onCleanup=>this.observeSidebar(onCleanup));
  }

  /** Tracks the rendered sidebar without mixing its lifetime with pagination scrolling. */
  private observeSidebar(onCleanup:(callback:()=>void)=>void):void {
    const sidebar=this.catalogSidebar()?.nativeElement;
    if(!sidebar)return;
    this.updateSidebarHeight(sidebar);
    this.watchSidebarSize(sidebar,onCleanup);
  }

  /** Releases the sidebar size observer whenever the rendered sidebar changes. */
  private watchSidebarSize(sidebar:HTMLElement,onCleanup:(callback:()=>void)=>void):void {
    if(typeof ResizeObserver==='undefined')return;
    const observer=new ResizeObserver(()=>this.updateSidebarHeight(sidebar));
    observer.observe(sidebar);
    onCleanup(()=>observer.disconnect());
  }

  /** Restores the results start only after the requested page has rendered, below the sticky header. */
  private restoreResultsPosition():void {
    if(this.pageScrollPending()&&this.state().status!=='loading')this.scrollResultsIntoView();
  }

  /** Consumes a requested scroll once a results region exists. */
  private scrollResultsIntoView():void {
    const target=this.catalogResults()?.nativeElement;
    if(!target)return;
    this.pageScrollPending.set(false);
    this.focusResults(target);
  }

  /** Keeps keyboard focus and scroll position together without a second browser-driven scroll. */
  private focusResults(target:HTMLElement):void {
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'start',behavior:'instant'});
  }

  /** Keeps the sticky offset accurate when filters expand, collapse or resize. */
  private updateSidebarHeight(sidebar: HTMLElement): void {
    sidebar.style.setProperty('--catalog-sidebar-height', `${sidebar.getBoundingClientRect().height}px`);
  }
  /** Changes category while preserving selected price and colour filters. */
  chooseCategory(categoryId: number | null): void {
    void this.router.navigate(['/products'], { queryParams: { categoryId }, queryParamsHandling: 'merge' });
  }
  readonly tagOptions = toSignal(this.products.tags().pipe(catchError(() => of([]))), {initialValue:[]});
  readonly selectedTags = toSignal(this.route.queryParamMap.pipe(map(params => (params.get('tags') || '').split(',').filter(Boolean).map(Number))), {initialValue:[] as number[]});
  readonly selectedTagOptions = computed(() => this.tagOptions().filter(tag => this.selectedTags().includes(tag.id)));
  /** Toggles master tags while retaining category, price and colour selections. */
  chooseTag(id: number, event: Event): void {
    event.preventDefault(); event.stopImmediatePropagation();
    const selected = this.selectedTags();
    const next = selected.includes(id) ? selected.filter(value => value !== id) : [...selected.filter(value => value > 0), id];
    void this.router.navigate([], {relativeTo:this.route,queryParams:{tags:next.length ? next.join(',') : null},queryParamsHandling:'merge'});
  }
  /** Removes tag restrictions without discarding the other filters. */
  clearTags(event: Event): void {
    event.preventDefault(); event.stopImmediatePropagation();
    void this.router.navigate([], {relativeTo:this.route,queryParams:{tags:null},queryParamsHandling:'merge'});
  }
  readonly selectedSearch=toSignal(this.route.queryParamMap.pipe(map(params=>params.get('search')?.trim()||null)),{initialValue:null});
  readonly selectedSort = toSignal(this.route.queryParamMap.pipe(map(params => params.get('sort') || (params.get('search')?'relevance':'latest'))), {initialValue:'latest'});
  /** Applies server ordering and retains the other catalog selections. */
  chooseSort(sort: string): void {
    if (!['latest','price-asc','price-desc','relevance'].includes(sort) || sort === this.selectedSort()) return;
    void this.router.navigate([], {relativeTo:this.route,queryParams:{sort},queryParamsHandling:'merge'});
  }
  readonly minimumPrice = signal('');
  readonly maximumPrice = signal('');
  readonly priceSliderFloor = computed(() => this.minimumPrice()==='' ? this.state().result?.priceMin??0 : Math.min(this.state().result?.priceMin??0,Number(this.minimumPrice())||0));
  readonly priceSliderLimit = computed(() => Math.max(this.state().result?.priceMax??0, Number(this.maximumPrice()) || 0, Number(this.minimumPrice()) || 0));
  readonly priceSliderMin = computed(() => this.minimumPrice()==='' ? this.priceSliderFloor() : Math.max(0,Number(this.minimumPrice())||0));
  readonly priceSliderMax = computed(() => this.maximumPrice() === '' ? this.priceSliderLimit() : Math.max(0, Number(this.maximumPrice()) || 0));
  /** Normalizes slider positions to the actual catalogue extent, including equal-price catalogues. */
  priceSliderPercent(value:number):number {return (value-this.priceSliderFloor())/Math.max(.01,this.priceSliderLimit()-this.priceSliderFloor())*100;}
  /** Keeps both handles ordered while sharing one visual price-range track. */
  slidePrice(value: string, minimum: boolean): void {
    const amount = Number(value);
    if (minimum) this.minimumPrice.set(String(Math.min(amount, this.priceSliderMax())));
    else this.maximumPrice.set(String(Math.max(amount, this.priceSliderMin())));
    this.priceError.set('');
  }

  readonly priceError = signal('');
  readonly priceRanges = computed(()=>cataloguePriceOptions(this.state().result?.priceRanges??[]));
  readonly selectedPrices = toSignal(this.route.queryParamMap.pipe(map(params => (params.get('priceRanges') || '').split(',').filter(Boolean))), {initialValue:[] as string[]});
  /** Toggles predefined price buckets while preserving category and colour selections. */
  choosePrice(key: string): void {
    const values = this.selectedPrices(); const next = values.includes(key) ? values.filter(x=>x!==key) : [...values,key];
    void this.router.navigate([], {relativeTo:this.route,queryParams:{priceRanges:next.length ? next.join(','):null,minPrice:null,maxPrice:null},queryParamsHandling:'merge'});
    this.minimumPrice.set(''); this.maximumPrice.set('');
  }
  /** Validates typed price bounds before applying them to server queries. */
  applyPrice(): void {
    const min = this.minimumPrice(), max = this.maximumPrice();
    if (!this.validPriceBounds(min, max)) { this.priceError.set('Enter a valid minimum and maximum price.'); return; }
    this.priceError.set('');
    void this.router.navigate([], {relativeTo:this.route,queryParams:{minPrice:min||null,maxPrice:max||null,priceRanges:null},queryParamsHandling:'merge'});
  }
  /** Rejects negative, nonnumeric or inverted typed bounds. */
  private validPriceBounds(min: string, max: string): boolean {
    const valid = (value: string) => !value || (Number.isFinite(Number(value)) && Number(value) >= 0);
    return valid(min) && valid(max) && !(min && max && Number(min) > Number(max));
  }
  /** Clears all price restrictions while preserving the other listing filters. */
  clearPrice(): void { this.minimumPrice.set(''); this.maximumPrice.set(''); this.priceError.set(''); void this.router.navigate([], {relativeTo:this.route,queryParams:{minPrice:null,maxPrice:null,priceRanges:null},queryParamsHandling:'merge'}); }
  /** Reads price counts from the complete server facet response. */
  priceCount(key: string): number { return this.state().result?.priceCounts?.[key] ?? 0; }

  readonly colourSearch = signal('');
  readonly showAllColours = signal(false);
  readonly colourFamilies = [
    {name:'Black',hex:'#000000'},{name:'Blue',hex:'#4169b1'},{name:'Brown',hex:'#a67640'},
    {name:'Grey',hex:'#a0a0a0'},{name:'Green',hex:'#388e3c'},{name:'Orange',hex:'#ef8d32'},
    {name:'Pink',hex:'#e88bae'},{name:'Purple',hex:'#8e44ad'},{name:'Red',hex:'#d83b3b'},
    {name:'White',hex:'#ffffff'},{name:'Yellow',hex:'#f1d448'}
  ];
  readonly selectedColours = toSignal(this.route.queryParamMap.pipe(map(params => (params.get('colours') || '').split(',').filter(Boolean))), {initialValue: [] as string[]});
  readonly filteredColours = computed(() => this.colourFamilies.filter(x => x.name.toLowerCase().includes(this.colourSearch().toLowerCase())));
  readonly shownColours = computed(() => this.showAllColours() || this.colourSearch() ? this.filteredColours() : this.filteredColours().slice(0,5));
  /** Applies OR matching between selected colour families and resets the server page. */
  chooseColour(name: string): void {
    const selected = this.selectedColours();
    const next = selected.includes(name) ? selected.filter(x => x !== name) : [...selected,name];
    void this.router.navigate([], {relativeTo:this.route,queryParams:{colours:next.length ? next.join(',') : null},queryParamsHandling:'merge'});
  }
  /** Removes colour selections without discarding the active category. */
  clearColours(): void { void this.router.navigate([], {relativeTo:this.route,queryParams:{colours:null},queryParamsHandling:'merge'}); }
  /** Reads colour counts without deriving them from the current page. */
  colourCount(name: string): number { return this.state().result?.colourCounts?.[name] ?? 0; }
  readonly columns = signal(3);
  /** Changes only the grid layout without requesting another product page. */
  chooseColumns(value: number, event: Event): void {
    event.preventDefault(); event.stopImmediatePropagation();
    if ([2,3,4].includes(value)) this.columns.set(value);
  }
  readonly pageSizes = CATALOG_PAGE_SIZES;
  readonly pageSize = signal(DEFAULT_CATALOG_PAGE_SIZE);
  private readonly paging = new BehaviorSubject({ page: 1, pageSize: DEFAULT_CATALOG_PAGE_SIZE });
  readonly pageCount = computed(() => Math.ceil((this.state().result?.totalCount ?? 0) / this.pageSize()));
  readonly page = computed(() => this.state().result?.page ?? 1);
  readonly visibleProducts = computed(() => this.state().result?.items ?? []);
  readonly pageNumbers = computed(() => {
    const start = Math.max(1, Math.min(this.page() - 2, this.pageCount() - 4));
    return Array.from({length: Math.min(5, this.pageCount())}, (_, i) => start + i);
  });
  /** Resets to the first server page when the page capacity changes. */
  changePageSize(value: string): void {
    const size = Number(value);
    if (!this.pageSizes.includes(size) || size === this.pageSize()) return;
    this.pageScrollPending.set(true);
    this.pageSize.set(size); this.paging.next({page: 1, pageSize: size});
  }
  /** Requests a valid different page without altering filters. */
  goToPage(page: number, event: Event): void {
    event.preventDefault();
    if (page === this.page() || page < 1 || page > this.pageCount())return;
    this.pageScrollPending.set(true);
    this.paging.next({page, pageSize: this.pageSize()});
  }
  /** Describes the displayed server page and selected category. */
  resultSummary(): string {
    const result = this.state().result;
    if (!result) return this.state().status === 'loading' ? 'Loading products…' : 'Products unavailable';
    return 'Showing ' + (result.totalCount ? ((this.page() - 1) * this.pageSize() + 1) + '–' + Math.min(this.page() * this.pageSize(), result.totalCount) : '0') + ' of ' + result.totalCount + ' results' +
      (result.categoryName ? ' · ' + result.categoryName + ' (including subcategories)' : '');
  }
  private lastQuery = '';
  private readonly query = this.route.queryParamMap.pipe(
    map(params => this.readQuery(params)),
    distinctUntilChanged((before, after) => JSON.stringify(before) === JSON.stringify(after)),
  );
  readonly state = toSignal(combineLatest([
    this.query, this.refresh.pipe(startWith(undefined)), this.paging,
  ]).pipe(switchMap(([query, , paging]) => this.loadPage(query, paging))),
    {initialValue:{status:'loading'} as CatalogState});

  /** Reads one coherent URL snapshot so a filter change issues one request. */
  private readQuery(params: ParamMap): CatalogQuery {
    const search=params.get('search')?.trim().slice(0,100);
    return {category:params.get('categoryId'),colours:params.get('colours'),filters:{
      minPrice:params.get('minPrice'),maxPrice:params.get('maxPrice'),priceRanges:params.get('priceRanges'),
      tags:params.get('tags'),...(search?{search}:{}),sort:params.get('sort') || (search?'relevance':'latest'),
    }};
  }

  /** Resets pagination only when filters change, retaining the current page on retry. */
  private loadPage(query: CatalogQuery, paging: {page:number;pageSize:number}): Observable<CatalogState> {
    const key = JSON.stringify(query);
    if (this.lastQuery !== key) {
      this.lastQuery = key; paging.page = 1;
      this.minimumPrice.set(query.filters.minPrice || '');
      this.maximumPrice.set(query.filters.maxPrice || '');
      this.priceError.set('');
    }
    if (!this.validCategory(query.category)) return of({status:'error',message:'This category link is invalid. Please choose a category.'});
    return this.requestPage(query, paging);
  }

  /** Rejects malformed identifiers before sending public catalog requests. */
  private validCategory(value: string|null): boolean {
    return value === null || (/^\d+$/.test(value) && Number.isSafeInteger(Number(value)) && Number(value) > 0);
  }

  /** Cancels obsolete HTTP work through switchMap and maps safe loading/error states. */
  private requestPage(query: CatalogQuery, paging: {page:number;pageSize:number}): Observable<CatalogState> {
    const id = query.category === null ? null : Number(query.category);
    return this.products.list(id,paging.page,paging.pageSize,query.colours,query.filters).pipe(
      map(result => ({status:'ready',result}) as CatalogState),
      catchError((error: HttpErrorResponse) => of<CatalogState>({status:'error',message:this.loadError(error)})),
      startWith<CatalogState>({status:'loading'}),
    );
  }

  /** Avoids exposing provider failures while distinguishing unavailable categories. */
  private loadError(error: HttpErrorResponse): string {
    return error.status === 404 ? 'This category is no longer available. Please choose another category.' : 'Products could not be loaded. Please try again.';
  }

  /** Retries the current catalog selection and page after a transient error. */
  retry(): void { this.refresh.next(); }
}
