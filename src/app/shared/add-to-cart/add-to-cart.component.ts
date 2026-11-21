import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { StorefrontProduct } from '../models/storefront-product';
import { CartService } from '../services/cart.service';

@Component({
  selector: 'app-add-to-cart', standalone: false, changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './add-to-cart.component.html', styleUrl: './add-to-cart.component.css',
})
export class AddToCartComponent {
  readonly detailStyle = input(false);
  readonly quantity = signal(1);
  /** Keeps the detail purchase quantity within the available stock limit. */
  changeQuantity(value: number, event: Event): void {
    event.preventDefault(); event.stopImmediatePropagation();
    this.quantity.set(Math.max(1,Math.min(this.product().stockCount,Number.isFinite(value) ? Math.floor(value) : 1)));
  }
  readonly product = input.required<StorefrontProduct>();
  readonly cart = inject(CartService);
  readonly feedback = signal('');
  async add(event: Event): Promise<void> {
    event.preventDefault(); event.stopImmediatePropagation();
    if (!await this.cart.add(this.product(),this.detailStyle() ? this.quantity() : 1)) { event.stopImmediatePropagation(); this.feedback.set(this.cart.message()); return; }
    this.feedback.set('');
    document.querySelector('.rbt-cart-side-menu')?.classList.add('side-menu-active');
    document.body.classList.add('cart-sidenav-menu-active');
  }
}
