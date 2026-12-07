import { afterRenderEffect, ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, distinctUntilChanged, map, Observable, of, startWith, switchMap } from 'rxjs';
import { StorefrontSimilarProducts } from '../models/storefront-product';
import { EcommerceProductsService } from '../services/ecommerce-products.service';
import { ProductQuickViewService } from '../services/product-quick-view.service';

type SimilarKind = 'similar' | 'frequently-bought' | 'cart';

/** Displays related catalogue cards as a grid or a responsive recommendation carousel. */
@Component({
  selector: 'app-product-similar-items', standalone: false,
  templateUrl: './product-similar-items.component.html', styleUrl: './product-similar-items.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductSimilarItemsComponent {
  readonly productId = input<number | null>(null);
  readonly cartProductIds = input<readonly number[]>([]);
  readonly kind = input<SimilarKind>('similar');
  readonly frequentlyBought = computed(() => this.kind() === 'frequently-bought');
  readonly carousel = computed(() => this.kind() !== 'similar');
  readonly heading = computed(() => this.frequentlyBought() ? 'Frequently Bought Together' : 'Similar items');
  readonly quickView = inject(ProductQuickViewService);
  private readonly products = inject(EcommerceProductsService);
  private readonly request = computed(() => ({ id: this.productId(), kind: this.kind(), cartIds: this.cartProductIds().join(',') }));
  readonly result = toSignal(toObservable(this.request).pipe(
    distinctUntilChanged((a, b) => a.id === b.id && a.kind === b.kind && a.cartIds === b.cartIds),
    switchMap(request => this.load(request.id, request.kind, request.cartIds).pipe(catchError(() => of(null)), startWith(null)))), { initialValue: null });
  private readonly track = viewChild<ElementRef<HTMLDivElement>>('carouselTrack');
  readonly canPrevious = signal(false);
  readonly canNext = signal(false);

  /** Recalculates navigation after products render and when the responsive viewport changes. */
  constructor() {
    afterRenderEffect(onCleanup => this.observeNavigation(onCleanup));
  }

  /** Registers one responsive carousel observer and cleans it up when the track changes. */
  private observeNavigation(onCleanup: (cleanup: () => void) => void): void {
    const track = this.navigationTrack();
    if (!track) return;
    this.updateNavigation(track);
    if (typeof ResizeObserver === 'undefined') return;
    onCleanup(this.watchTrack(track));
  }

  /** Only carousel layouts require scroll navigation. */
  private navigationTrack(): HTMLElement | undefined {
    return this.carousel() ? this.track()?.nativeElement : undefined;
  }

  /** Watches carousel dimensions without polling. */
  private watchTrack(track: HTMLElement): () => void {
    const observer = new ResizeObserver(() => this.updateNavigation(track));
    observer.observe(track);
    return () => observer.disconnect();
  }

  /** Retrieves the correct server-owned product selection without background polling. */
  private load(id: number | null, kind: SimilarKind, cartIds: string): Observable<StorefrontSimilarProducts | null> {
    if (kind === 'cart') return this.loadCart(cartIds);
    if (id === null) return of(null);
    return kind === 'similar' ? this.products.similar(id) : this.products.frequentlyBoughtTogether(id).pipe(
      map(products => ({ viewerWindowMinutes: 0, items: products.map(product => ({ product, viewerCount: 0 })) })));
  }

  /** Avoids catalogue requests when the cart is empty. */
  private loadCart(cartIds: string) {
    return cartIds ? this.products.cartRecommendations(cartIds.split(',').map(Number)) : of(null);
  }

  /** Moves one visible page in the requested direction, respecting reduced-motion preferences. */
  move(direction: -1 | 1): void {
    const track = this.track()?.nativeElement;
    if (!track) return;
    const reducedMotion = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollBy({ left: direction * (track.clientWidth + 16), behavior: reducedMotion ? 'auto' : 'smooth' });
  }

  /** Updates controls from the actual scroll bounds rather than the card count. */
  updateNavigation(track: HTMLElement): void {
    this.canPrevious.set(track.scrollLeft > 1);
    this.canNext.set(track.scrollLeft + track.clientWidth < track.scrollWidth - 1);
  }

  /** Describes actual distinct viewers in the server-provided rolling time window. */
  viewerLabel(count: number, minutes: number): string {
    return `${count} ${count === 1 ? 'person viewed' : 'people viewed'} this item in the last ${minutes} minutes`;
  }
}
