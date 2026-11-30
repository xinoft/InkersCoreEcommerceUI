import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Renders an actual approved average, including fractional stars and an explicit empty-review hover label. */
@Component({
  selector: 'app-product-rating', standalone: true,
  templateUrl: './product-rating.component.html', styleUrl: './product-rating.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductRatingComponent {
  readonly average = input(0);
  readonly count = input(0);
  readonly stars = [1, 2, 3, 4, 5];
  readonly description = computed(() => this.count() > 0
    ? `${this.average().toFixed(1)} out of 5 stars · ${this.count()} ${this.count() === 1 ? 'review' : 'reviews'}`
    : 'No reviews yet');

  /** Fills each star proportionally; products without approved reviews always stay grey. */
  fill(star: number): number {
    return this.count() > 0 ? Math.min(100, Math.max(0, (this.average() - star + 1) * 100)) : 0;
  }
}
