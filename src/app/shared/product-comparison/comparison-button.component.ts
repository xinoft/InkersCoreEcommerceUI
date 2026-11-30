import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { StorefrontProduct } from '../models/storefront-product';
import { ProductComparisonService } from '../services/product-comparison.service';

/** Shares the template's compare control across product cards, details and quick view. */
@Component({ selector: 'app-comparison-button', standalone: true, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<button type="button" [class]="buttonClass()" [class.added-compare]="selected()" [attr.aria-pressed]="selected()" [attr.aria-label]="variant()==='icon'?buttonLabel():null" [attr.title]="variant()==='icon'?buttonLabel():null" (click)="add($event)"><i class="fa-regular fa-scale-balanced" aria-hidden="true"></i>@if(variant()!=='icon'){ {{buttonLabel()}} }</button>`,
  styles: [`:host{display:contents}button{white-space:normal}
    button.rbt-quick-link{display:inline-flex;align-items:center;gap:4px;border:0;background:transparent;padding:0;color:inherit;cursor:pointer}
    button:focus-visible{outline:2px solid var(--color-primary);outline-offset:2px}`] })
export class ComparisonButtonComponent {
  readonly comparison = inject(ProductComparisonService);
  readonly product = input.required<StorefrontProduct>();
  readonly variant = input<'link' | 'card' | 'icon'>('card');
  readonly label = input('Add To Compare');
  readonly selectedLabel = input('Added to comparison');
  readonly selected = computed(() => this.comparison.contains(this.product().id));
  readonly buttonLabel = computed(() => this.selected() ? this.selectedLabel() : this.label());
  /** Uses the original circular icon styling for product listings, without the legacy demo activation class. */
  readonly buttonClass = computed(() => this.variant()==='icon' ? 'rbt-quick-btn listing-quick-action listing-compare' : this.variant()==='link' ? 'rbt-quick-link' : 'rbt-btn rbt-btn-border rbt-btn-sm rbt-square-btn d-block rbt-btn-transparent has-left-icon');
  /** Stops legacy template handlers from showing a demo comparison or duplicate toast. */
  add(event: Event): void { event.preventDefault(); event.stopImmediatePropagation(); this.comparison.add(this.product()); }
}
