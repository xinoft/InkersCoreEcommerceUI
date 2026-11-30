import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { interval, map } from 'rxjs';
import { CartService } from '../../shared/services/cart.service';

/** Displays the same private coupon list as the cart without applying a code while browsing. */
@Component({
  selector: 'app-product-offers',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './product-offers.component.html',
  styleUrl: './product-offers.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductOffersComponent {
  private readonly cart = inject(CartService);
  private readonly now = toSignal(interval(1000).pipe(map(() => Date.now())), { initialValue: Date.now() });
  // The API owns customer, usage and enabled-state eligibility. Expiry also updates on an open page.
  readonly coupons = computed(() => this.cart.availableCoupons().filter(coupon =>
    !coupon.expiresAt || Date.parse(coupon.expiresAt) > this.now()));
  readonly message = signal('');

  /** Uses the browser clipboard and leaves a selectable code available when permission is denied. */
  async copy(code: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(code);
      this.message.set('Coupon code copied: ' + code);
    } catch {
      this.message.set('Could not copy automatically. Select and copy the code: ' + code);
    }
  }
}
