import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { CartService } from './cart.service';
import { CheckoutService } from './checkout.service';
import { CustomerAuthService } from './customer-auth.service';
import { DeliveryAddressSelectionService } from './delivery-address-selection.service';

/** Shares one server-calculated shipping estimate between the cart and its drawer. */
@Injectable({ providedIn: 'root' })
export class CartDeliveryEstimateService {
  private readonly cart = inject(CartService);
  private readonly checkout = inject(CheckoutService);
  private readonly auth = inject(CustomerAuthService);
  private readonly selection = inject(DeliveryAddressSelectionService);
  private readonly estimate = signal<number | null>(null);
  readonly loading = signal(false);
  readonly charge = computed(() => this.cart.freeDelivery() ? 0 : this.estimate());
  readonly total = computed(() => {
    const merchandise = this.cart.totalAmount();
    return merchandise == null ? null : merchandise + (this.charge() ?? 0);
  });

  constructor() {
    effect(onCleanup => {
      const customer = this.auth.customer();
      const addressId = customer ? this.selection.selectedAddress(customer.id) : null;
      const items = this.cart.items();
      this.cart.couponCode();
      this.cart.totalAmount();
      this.estimate.set(null);
      this.loading.set(false);
      if (!customer || !items.length) return;
      let current = true;
      this.loading.set(true);
      void this.checkout.quote(addressId).then(quote => {
        if (current) this.estimate.set(quote.deliveryCharge ?? (quote.isFreeDelivery ? 0 : null));
      }).catch(() => undefined).finally(() => { if (current) this.loading.set(false); });
      onCleanup(() => { current = false; });
    });
  }
}
