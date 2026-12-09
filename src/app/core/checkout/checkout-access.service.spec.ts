import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { CheckoutAccessService } from './checkout-access.service';
import { CartService } from '../../shared/services/cart.service';
import { HttpClient } from '@angular/common/http';
import { from, map } from 'rxjs';
import { CustomerAuthService } from '../../shared/services/customer-auth.service';
import { CheckoutPaymentApi } from '../../shared/services/checkout-payment-api.service';
import { CheckoutService } from '../../shared/services/checkout.service';
import { PaymentStatus } from '../../shared/models/payment';

describe('Empty-cart checkout access', () => {
  const keys = ['inkers.checkout.payment.7.id', 'inkers.checkout.payment.7', 'inkers.checkout.pending.7'];
  beforeEach(() => keys.forEach(key => sessionStorage.removeItem(key)));
  afterEach(() => keys.forEach(key => sessionStorage.removeItem(key)));
  function setup() {
    const cart = { refresh: vi.fn().mockResolvedValue(true), items: signal<any[]>([]) };
    const auth = { restoreSession: vi.fn().mockResolvedValue(undefined), customer: signal<any>(null) };
    const payments = { active: vi.fn().mockResolvedValue(null), read: vi.fn().mockRejectedValue(new Error('Not found')) };
    const checkout = { find: vi.fn().mockRejectedValue(new Error('Not found')) };
    TestBed.configureTestingModule({ providers: [
      { provide: CartService, useValue: cart }, { provide: CustomerAuthService, useValue: auth },
      { provide: HttpClient, useValue: { get: () => from(cart.refresh()).pipe(map(verified => { if (!verified) throw new Error('Cart unavailable'); return { items: cart.items() }; })) } },
      { provide: CheckoutPaymentApi, useValue: payments }, { provide: CheckoutService, useValue: checkout }
    ] });
    return { access: TestBed.inject(CheckoutAccessService), cart, auth, payments, checkout };
  }
  it('blocks an empty guest cart and allows a freshly loaded nonempty cart', async () => {
    const { access, cart } = setup(); expect(await access.canEnter()).toBe(false);
    cart.items.set([{ quantity: 1 }]); expect(await access.canEnter()).toBe(true);
  });
  it('waits for the cart request rather than rejecting the initial empty state', async () => {
    const { access, cart } = setup();
    cart.refresh.mockImplementation(async () => { cart.items.set([{ quantity: 1 }]); return true; });
    expect(await access.canEnter()).toBe(true);
  });
  it('does not trust stale items after a failed cart refresh', async () => {
    const { access, cart } = setup(); cart.items.set([{ quantity: 1 }]); cart.refresh.mockResolvedValue(false);
    expect(await access.canEnter()).toBe(false);
  });
  it('blocks an empty signed-in cart without an existing transaction', async () => {
    const { access, auth } = setup(); auth.customer.set({ id: 7 }); expect(await access.canEnter()).toBe(false);
  });
  it('keeps a server-confirmed in-progress payment recoverable with an empty cart', async () => {
    const { access, auth, payments } = setup(); auth.customer.set({ id: 7 });
    payments.active.mockResolvedValue({ transactionId: 'confirmed', status: PaymentStatus.Capturing });
    expect(await access.canEnter()).toBe(true);
  });
  it('rejects an unverified browser payment marker and a closed unpaid transaction', async () => {
    const { access, auth, payments } = setup(); auth.customer.set({ id: 7 });
    sessionStorage.setItem(keys[0], 'unverified'); expect(await access.canEnter()).toBe(false);
    payments.read.mockResolvedValue({ transactionId: 'confirmed', status: PaymentStatus.Cancelled, order: null });
    expect(await access.canEnter()).toBe(false);
  });
  it('allows a completed server-confirmed receipt to be recovered after cart clearing', async () => {
    const { access, auth, checkout } = setup(); auth.customer.set({ id: 7 });
    sessionStorage.setItem(keys[2], JSON.stringify({ operationId: 'pending-order' })); checkout.find.mockResolvedValue({ id: 12 });
    expect(await access.canEnter()).toBe(true);
  });
});
