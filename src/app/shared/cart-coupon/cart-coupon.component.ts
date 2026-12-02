import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CartService } from '../services/cart.service';

/** Shared cart and checkout coupon controls backed by authoritative API totals. */
@Component({
  selector: 'app-cart-coupon',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './cart-coupon.component.html',
  styleUrl: './cart-coupon.component.css',
  host: { '[class.compact-coupon]': 'compact' },
})
export class CartCouponComponent {
  readonly cart = inject(CartService);
  @Input() disabled = false;
  @Input() compact = false;
  @Output() changed = new EventEmitter<void>();
  readonly expanded = signal(true);
  readonly code = signal('');
  readonly error = signal('');
  /** Replaces the selection only after API validation, then refreshes the checkout quote. */
  async apply(event?: Event): Promise<void> {
    event?.preventDefault();
    if (this.disabled || this.cart.loading() || !this.code().trim()) return;
    this.error.set('');
    if (await this.cart.applyCoupon(this.code())) {
      this.code.set('');
      this.changed.emit();
    } else this.error.set(this.cart.message());
  }
  /** Selects an assigned coupon through the same validated apply workflow as typed codes. */
  async choose(code: string): Promise<void> {
    this.code.set(code);
    await this.apply();
  }
  /** Removes even an ineligible saved code so checkout can quote the remaining cart. */
  async remove(): Promise<void> {
    if (this.disabled || this.cart.loading()) return;
    this.error.set('');
    if (await this.cart.removeCoupon()) this.changed.emit();
    else this.error.set(this.cart.message());
  }
}
