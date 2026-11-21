import { StorefrontProduct } from '../../shared/models/storefront-product';
import { ChangeDetectionStrategy, Component, HostListener, inject, OnInit } from '@angular/core';
import { WishlistService } from '../../shared/services/wishlist.service';
import { TemplatePage } from '../template-page';

/** Displays immutable saved prices beside current prices and retains unavailable product entries. */
@Component({ selector: 'app-wishlist', standalone: false, templateUrl: './wishlist.component.html',
  styleUrl: './wishlist.component.css', changeDetection: ChangeDetectionStrategy.OnPush })
export class WishlistComponent extends TemplatePage implements OnInit {
  readonly wishlist = inject(WishlistService);
  protected override readonly pageTitle = 'Wishlist';
  /** Selects an actual product image without using template sample products. */
  image(product: StorefrontProduct | null): string | null {
    return product?.files.find(file => file.contentType.startsWith('image/'))?.url || null;
  }
  /** Prevents broken image placeholders when stored media is unavailable. */
  hideImage(event: Event): void { (event.target as HTMLImageElement).hidden = true; }
  /** Refreshes when navigating back to a previously loaded wishlist. */
  ngOnInit(): void { this.refresh(); }
  /** Rechecks prices when a shopper returns to the wishlist tab. */
  @HostListener('window:focus') refresh(): void { void this.wishlist.refresh(); }
}
