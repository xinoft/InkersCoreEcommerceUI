import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { StorefrontProduct } from '../models/storefront-product';
import { CartService } from '../services/cart.service';
import { maximumQuantity, minimumQuantity } from '../models/product-quantity';

@Component({
  selector: 'app-add-to-cart', standalone: false, changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './add-to-cart.component.html', styleUrl: './add-to-cart.component.css',
})
export class AddToCartComponent {
  /** Uses the template's short Add action in compact product recommendation rows. */
  readonly compact = input(false);
  readonly detailStyle = input(false);
  readonly product = input.required<StorefrontProduct>();
  readonly minimum = computed(() => minimumQuantity(this.product()));
  readonly maximum = computed(() => maximumQuantity(this.product()));
  readonly quantity = linkedSignal(() => minimumQuantity(this.product()));
  /** Keeps the detail purchase quantity within the available stock limit. */
  changeQuantity(value: number, event: Event): void {
    event.preventDefault(); event.stopImmediatePropagation();
    this.quantity.set(Math.max(this.minimum(), Math.min(this.maximum(), Number.isFinite(value) ? Math.floor(value) : this.minimum())));
  }
  readonly cart = inject(CartService);
  readonly feedback = signal('');
  async add(event: Event): Promise<void> {
    event.preventDefault(); event.stopImmediatePropagation();
    if (!await this.submitQuantity()) { this.feedback.set(this.cart.message()); return; }
    this.openCart();
  }
  /** Sends the selected detail quantity or the minimum quick-add quantity. */
  private submitQuantity(): Promise<boolean> {
    return this.cart.add(this.product(), this.detailStyle() ? this.quantity() : this.minimum());
  }
  /** Opens the template's existing cart drawer after a successful addition. */
  private openCart(): void {
    this.feedback.set('');
    document.querySelector('.rbt-cart-side-menu')?.classList.add('side-menu-active');
    document.body.classList.add('cart-sidenav-menu-active');
  }
}
