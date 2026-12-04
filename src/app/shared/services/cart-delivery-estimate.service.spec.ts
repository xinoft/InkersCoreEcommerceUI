import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CartDeliveryEstimateService } from './cart-delivery-estimate.service';
import { CartService } from './cart.service';
import { CheckoutService } from './checkout.service';
import { CustomerAuthService } from './customer-auth.service';
import { DeliveryAddressSelectionService } from './delivery-address-selection.service';
import { CheckoutQuote } from '../models/checkout';

describe('Cart delivery estimate', () => {
  it('updates the total from the newest address and ignores outdated estimates', async () => {
    const customer = signal({ id: 7 });
    const totalAmount = signal(1000);
    const items = signal([{ quantity: 1 }]);
    const requests: { address: number | null; resolve: (quote: CheckoutQuote) => void }[] = [];
    const quote = vi.fn((address: number | null) => new Promise<CheckoutQuote>(resolve => requests.push({ address, resolve })));
    TestBed.configureTestingModule({ providers: [
      { provide: CartService, useValue: { items, totalAmount, couponCode: signal(null), freeDelivery: signal(false) } },
      { provide: CheckoutService, useValue: { quote } },
      { provide: CustomerAuthService, useValue: { customer } }
    ] });
    const selection = TestBed.inject(DeliveryAddressSelectionService);
    selection.select(7, 1);
    const service = TestBed.inject(CartDeliveryEstimateService);
    TestBed.tick();
    expect(requests[0].address).toBe(1);
    selection.select(7, 2);
    TestBed.tick();
    expect(requests[1].address).toBe(2);
    requests[1].resolve({ deliveryCharge: 180 } as CheckoutQuote);
    await Promise.resolve();
    expect(service.charge()).toBe(180);
    expect(service.total()).toBe(1180);
    requests[0].resolve({ deliveryCharge: 80 } as CheckoutQuote);
    await Promise.resolve();
    expect(service.charge()).toBe(180);
  });
});
