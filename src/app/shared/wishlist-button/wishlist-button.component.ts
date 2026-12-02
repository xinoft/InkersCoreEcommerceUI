import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { WishlistService } from '../services/wishlist.service';

/** Reusable wishlist control shared by catalog cards and product details. */
@Component({ selector: 'app-wishlist-button', standalone: false, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<button type="button" [class]="buttonClass()" [class.added-wishlist]="stacked()&&wishlist.contains(productId())" [disabled]="wishlist.busy()" [attr.data-bs-toggle]="wishlist.auth.customer() ? null : 'modal'" [attr.data-bs-target]="wishlist.auth.customer() ? null : '#signinModal'" [attr.aria-label]="wishlist.contains(productId()) ? 'Remove from wishlist' : 'Add to wishlist'" [attr.aria-pressed]="wishlist.contains(productId())" (click)="toggle($event)"><i class="fa-heart" [class.fa-solid]="wishlist.contains(productId())" [class.fa-regular]="!wishlist.contains(productId())"></i> @if (!compact()&&!stacked()) { {{ wishlist.contains(productId()) ? 'Saved' : 'Wishlist' }} }</button>
`,
})
export class WishlistButtonComponent {
  readonly productId = input.required<number>();
  readonly themeLink = input(false);
  readonly compact = input(false);
  /** Uses the original fashion-card circular style without changing other wishlist controls. */
  readonly round = input(false);
  readonly stacked = input(false);
  /** Matches the template's in-image circular paired actions without activating demo handlers. */
  readonly buttonClass = computed(()=>this.stacked()?'rbt-quick-btn listing-overlay-action listing-wishlist':this.round()?'rbt-wishlisted-btn rbt-round-btn bg-light-one':this.themeLink()?'rbt-quick-link':this.compact()?'rbt-quick-btn':'rbt-btn rbt-btn-border rbt-btn-sm');
  readonly wishlist = inject(WishlistService);

  /** Uses the authenticated wishlist service and provides item-specific feedback. */
  async toggle(event: Event): Promise<void> {
    // Let the existing Bootstrap modal handler receive guest clicks.
    if (!this.wishlist.auth.customer()) {

      return;
    }
    event.preventDefault(); event.stopImmediatePropagation();
    const remove = this.wishlist.contains(this.productId());
    await this.wishlist.change(this.productId(), remove);

  }
}

