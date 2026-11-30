import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, distinctUntilChanged, of, startWith, switchMap } from 'rxjs';
import { StorefrontProduct } from '../models/storefront-product';
import { EcommerceProductsService } from '../services/ecommerce-products.service';
import { CartService } from '../services/cart.service';
import { WishlistService } from '../services/wishlist.service';

/** Shows the current product and a bounded cross-selling sample with shared cart and wishlist workflows. */
@Component({ selector: 'app-product-cross-sells', standalone: false, changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './product-cross-sells.component.html', styleUrl: './product-cross-sells.component.css' })
export class ProductCrossSellsComponent {
  readonly product = input.required<StorefrontProduct>();
  private readonly api = inject(EcommerceProductsService);
  readonly cart = inject(CartService);
  readonly wishlist = inject(WishlistService);
  private alive = true;
  private readonly source = computed(() => this.product().id);
  private readonly failedImages = signal<ReadonlySet<string>>(new Set());
  readonly selected = signal<ReadonlySet<number>>(new Set());
  readonly action = signal<'cart' | 'wishlist' | null>(null);
  readonly message = signal('');
  readonly crossSells = toSignal(toObservable(this.source).pipe(distinctUntilChanged(), switchMap(id =>
    this.api.crossSells(id).pipe(catchError(() => of([])), startWith([])))), { initialValue: [] as StorefrontProduct[] });
  readonly products = computed(() => [this.product(), ...this.crossSells().filter(item => item.id !== this.product().id).slice(0, 2)]);
  readonly picked = computed(() => this.products().filter(item => this.selected().has(item.id)));
  readonly busy = computed(() => !!this.action() || this.cart.loading() || this.wishlist.busy());
  readonly canAddCart = computed(() => this.picked().length > 0 && this.picked().every(item => this.purchasable(item)));
  readonly total = computed(() => this.subtotal(this.picked()));

  /** Selects available products initially, leaving sold-out products visible and independently selectable for wishlists. */
  constructor() {
    inject(DestroyRef).onDestroy(() => { this.alive = false; });
    effect(() => this.initializeSelection(this.products()));
  }
  /** Resets a new bundle without overwriting selection changes on every render. */
  private initializeSelection(products: StorefrontProduct[]): void {
    this.selected.set(new Set(products.filter(product => this.purchasable(product)).map(product => product.id)));
    this.message.set('');
  }
  /** Requires real stock and a known current price for a cart selection. */
  private purchasable(product: StorefrontProduct): boolean { return product.stockCount > 0 && product.currentPrice != null; }
  /** Sums minor units to avoid floating-point rounding in the displayed selection subtotal. */
  private subtotal(products: StorefrontProduct[]): number | null {
    if (products.some(product => product.currentPrice == null)) return null;
    return products.reduce((sum, product) => sum + Math.round(product.currentPrice! * 100), 0) / 100;
  }
  /** Shares selection between the image checkbox and its product label without changing the product variant. */
  toggle(id: number, checked: boolean): void {
    if (this.busy()) return;
    this.selected.update(previous => this.nextSelection(previous, id, checked));
    this.message.set('');
  }
  /** Copies selection state instead of mutating a signal's current set. */
  private nextSelection(previous: ReadonlySet<number>, id: number, checked: boolean): ReadonlySet<number> {
    const next = new Set(previous);
    if (checked) next.add(id); else next.delete(id);
    return next;
  }
  /** Uses only real uploaded images, preferring the saved default. */
  image(product: StorefrontProduct): string | null {
    return product.files.filter(file => file.contentType.startsWith('image/') && !!file.url && !this.failedImages().has(file.url))
      .sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.id - b.id)[0]?.url ?? null;
  }
  /** Tries another uploaded image after a failed URL, without substituting a demo product. */
  imageFailed(url: string): void { this.failedImages.update(previous => new Set([...previous, url])); }
  /** Sends all selected products together so stock or capacity failures cannot partially add the bundle. */
  async addCart(): Promise<void> {
    if (!this.startCart()) return;
    const source = this.source();
    const saved = await this.cart.addBundle(this.picked());
    this.finishCart(source, saved);
  }
  /** Starts only a valid, non-overlapping cart action. */
  private startCart(): boolean {
    if (this.busy() || !this.canAddCart()) return false;
    this.startAction('cart');
    return true;
  }
  /** Tracks local button loading and returns the product identity owning the action. */
  private startAction(action: 'cart' | 'wishlist'): number {
    this.action.set(action); this.message.set('');
    return this.source();
  }
  /** Discards results for a destroyed or different product view. */
  private finishCart(source: number, saved: boolean): void {
    this.action.set(null);
    if (!this.current(source)) return;
    this.cartResult(saved);
  }
  /** Opens the shared cart only after the complete selected bundle is accepted. */
  private cartResult(saved: boolean): void {
    if (!saved) { this.message.set(this.cart.message()); return; }
    this.message.set('Selected products were added to your cart.');
    document.querySelector('.rbt-cart-side-menu')?.classList.add('side-menu-active');
    document.body.classList.add('cart-sidenav-menu-active');
  }
  /** Lets the existing sign-in modal handle guests and saves signed-in selections idempotently. */
  async saveWishlist(event: Event): Promise<void> {
    const owner = this.wishlist.auth.customer()?.id;
    if (!this.canSaveWishlist(owner)) return;
    event.preventDefault();
    await this.writeWishlist(owner);
  }
  /** Runs a signed-in wishlist operation after synchronous event handling. */
  private async writeWishlist(owner: number): Promise<void> {
    const source = this.startAction('wishlist');
    const saved = await this.saveWishlistItems(this.picked(), source, owner);
    this.finishWishlist(source, owner, saved);
  }
  /** Preserves native guest sign-in behavior and prevents empty or overlapping saves. */
  private canSaveWishlist(owner: number | undefined): owner is number {
    return !!owner && !this.busy() && this.picked().length > 0;
  }
  /** Shows private workflow feedback only in the original authenticated context. */
  private finishWishlist(source: number, owner: number, saved: boolean): void {
    this.action.set(null);
    if (!this.currentOwner(source, owner)) return;
    this.message.set(saved ? 'Selected products are saved to your wishlist.' : this.wishlist.message());
  }
  /** Stops a multi-item wishlist operation if navigation, sign-out or a request failure changes its context. */
  private async saveWishlistItems(products: StorefrontProduct[], source: number, owner: number): Promise<boolean> {
    for (const product of products) {
      if (!this.currentOwner(source, owner)) return false;
      if (!await this.saveWishlistItem(product.id)) return false;
    }
    return this.currentOwner(source, owner);
  }
  /** Skips already-saved products so a retry cannot toggle or duplicate existing wishlist entries. */
  private async saveWishlistItem(id: number): Promise<boolean> { return this.wishlist.contains(id) || await this.wishlist.change(id); }
  /** Prevents pending work from updating a different product or destroyed view. */
  private current(source: number): boolean { return this.alive && this.source() === source; }
  /** Keeps private wishlist writes scoped to their original customer. */
  private currentOwner(source: number, owner: number): boolean { return this.current(source) && this.wishlist.auth.customer()?.id === owner; }
}
