import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, distinctUntilChanged, of, startWith, switchMap } from 'rxjs';
import { EcommerceProductsService } from '../services/ecommerce-products.service';
import { StorefrontProduct, StorefrontProductUpsells } from '../models/storefront-product';

const empty: StorefrontProductUpsells = { reviewsEnabled: false, items: [] };

/** Shows configured live alternatives only, cancelling stale reads during product navigation. */
@Component({ selector: 'app-product-alternatives', standalone: false,
  templateUrl: './product-alternatives.component.html', styleUrl: './product-alternatives.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush })
export class ProductAlternativesComponent {
  readonly productId = input.required<number>();
  private readonly products = inject(EcommerceProductsService);
  private readonly failedImages = signal<ReadonlySet<string>>(new Set());
  readonly data = toSignal(toObservable(this.productId).pipe(distinctUntilChanged(), switchMap(id =>
    this.products.upsells(id).pipe(catchError(() => of(empty)), startWith(empty)))), { initialValue: empty });
  // Keep the sampled products and their relative random order, placing sold-out entries last.
  readonly items = computed(() => this.data().items.filter(item => item.product.id !== this.productId()).slice(0, 4)
    .sort((a, b) => Number(b.product.stockCount > 0) - Number(a.product.stockCount > 0)));

  /** Prefers a saved default image and tries other real uploads after an unavailable image. */
  image(product: StorefrontProduct): string | null {
    return product.files.filter(file => file.contentType.startsWith('image/') && !!file.url && !this.failedImages().has(file.url))
      .sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.id - b.id)[0]?.url ?? null;
  }
  /** Removes unavailable uploads without substituting another product's sample photo. */
  imageFailed(url: string): void { this.failedImages.update(previous => new Set([...previous, url])); }
}
