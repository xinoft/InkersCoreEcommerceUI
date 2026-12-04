import { afterRenderEffect, ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, distinctUntilChanged, map, of, startWith, switchMap } from 'rxjs';
import { EcommerceProductsService } from '../services/ecommerce-products.service';
import { ProductQuickViewService } from '../services/product-quick-view.service';

/** Displays related catalogue cards as a similar-product grid or a purchased-together carousel. */
@Component({
  selector: 'app-product-similar-items', standalone: false,
  templateUrl: './product-similar-items.component.html', styleUrl: './product-similar-items.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductSimilarItemsComponent {
  readonly productId = input.required<number>();
  readonly kind = input<'similar' | 'frequently-bought'>('similar');
  readonly carousel = computed(() => this.kind() === 'frequently-bought');
  readonly heading = computed(() => this.carousel() ? 'Frequently Bought Together' : 'Similar items');
  readonly quickView = inject(ProductQuickViewService);
  private readonly products = inject(EcommerceProductsService);
  private readonly request = computed(() => ({ id: this.productId(), kind: this.kind() }));
  readonly result = toSignal(toObservable(this.request).pipe(
    distinctUntilChanged((a, b) => a.id === b.id && a.kind === b.kind),
    switchMap(request => this.load(request.id, request.kind).pipe(catchError(() => of(null)), startWith(null)))), { initialValue: null });
  private readonly track = viewChild<ElementRef<HTMLDivElement>>('carouselTrack');
  readonly canPrevious = signal(false);
  readonly canNext = signal(false);

  /** Recalculates navigation after products render and when the responsive viewport changes. */
  constructor() {
    afterRenderEffect(onCleanup => {
      const track = this.track()?.nativeElement;
      if (!this.carousel() || !track) return;
      this.updateNavigation(track);
      if (typeof ResizeObserver === 'undefined') return;
      const observer = new ResizeObserver(() => this.updateNavigation(track));
      observer.observe(track);
      onCleanup(() => observer.disconnect());
    });
  }

  /** Retrieves the correct server-owned product selection without background polling. */
  private load(id: number, kind: 'similar' | 'frequently-bought') {
    return kind === 'similar' ? this.products.similar(id) : this.products.frequentlyBoughtTogether(id).pipe(
      map(products => ({ viewerWindowMinutes: 0, items: products.map(product => ({ product, viewerCount: 0 })) })));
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
