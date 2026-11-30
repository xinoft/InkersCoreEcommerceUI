import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { StorefrontProduct } from '../models/storefront-product';

/** Uses uploaded media only, trying another actual image when a URL fails. */
@Component({ selector: 'app-comparison-image', standalone: true, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if(image(); as url){<img [src]="url" [alt]="product()?.name || ''" loading="lazy" (error)="failed(url)">} @else {<i class="fa-regular fa-image" aria-label="No product image"></i>}`,
  styles: [':host{display:grid;place-items:center;width:100%;height:100%;min-height:72px;background:var(--color-gray-50,#f7f8fa);border-radius:inherit}img{width:100%;height:100%;object-fit:contain;max-height:inherit}i{font-size:28px;color:#89909b}'] })
export class ComparisonImageComponent {
  readonly product = input<StorefrontProduct | null>(null);
  private readonly failures = signal<ReadonlySet<string>>(new Set());
  readonly image = computed(() => (this.product()?.files ?? []).filter(file => file.contentType.startsWith('image/') && !!file.url && !this.failures().has(file.url))
    .sort((a,b) => Number(b.isDefault) - Number(a.isDefault) || a.id - b.id)[0]?.url ?? null);
  /** Excludes broken URLs without substituting a different sample product. */
  failed(url: string): void { this.failures.update(value => new Set([...value, url])); }
}
