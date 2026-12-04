import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ProductQuickViewService } from '../services/product-quick-view.service';
import { ProductVariant } from '../models/storefront-product';
import { variantChoices } from '../../core/product-details/variant-selection';

/** Presents only real selected-product information in a compact preview. */
@Component({ selector: 'app-product-quick-view', standalone: false,
  templateUrl: './product-quick-view.component.html', styleUrl: './product-quick-view.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush })
export class ProductQuickViewComponent {
  readonly quick = inject(ProductQuickViewService);
  readonly product = computed(() => {
    const selected = this.quick.selected();
    const loaded = this.quick.state().product;
    return loaded?.id === selected?.id ? loaded : selected;
  });
  readonly chosen = signal('');
  readonly failed = signal<ReadonlySet<string>>(new Set());
  readonly images = computed(() => (this.product()?.files || [])
    .filter(file => file.contentType.startsWith('image/') && !!file.url && !this.failed().has(file.url))
    .sort((a,b) => Number(b.isDefault) - Number(a.isDefault) || a.id - b.id));
  readonly image = computed(() => this.images().find(file => file.url === this.chosen())?.url || this.images()[0]?.url || null);
  readonly imagePosition = computed(() => this.images().findIndex(file => file.url === this.image()) + 1);
  readonly viewers = computed(() => {
    const state = this.quick.state();
    return state.product?.id === this.product()?.id && state.activity?.showViewers && state.activity.viewerCount > 0 ? state.activity : null;
  });
  readonly saving = computed(() => {
    const product = this.product();
    return product?.price != null && product.currentPrice != null && product.price > 0 && product.currentPrice >= 0 && product.currentPrice < product.price
      ? Math.round((product.price - product.currentPrice) / product.price * 100) : 0;
  });
  /** Moves through the current product's valid images, wrapping at either end. */
  moveImage(direction: number): void {
    const images = this.images();
    if (images.length < 2) return;
    const current = images.findIndex(file => file.url === this.image());
    this.chosen.set(images[(current + direction + images.length) % images.length].url);
  }
  /** Keeps actual linked colour, size and custom-attribute combinations consistent with product details. */
  choices(key: string): ProductVariant[] {
    const product = this.product();
    return product ? variantChoices(product, product.variants || [], key) : [];
  }
  /** Removes a failed image so the next actual image or a neutral empty state is shown. */
  imageFailed(event: Event): void {
    const url = (event.target as HTMLImageElement).getAttribute('src');
    if (url) this.failed.update(current => new Set([...current, url]));
  }
}
