import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CustomerAuthService } from './customer-auth.service';
import { WishlistService } from './wishlist.service';

describe('Customer wishlist state', () => {
  const customer = signal<object | null>(null);
  const line = { productId: 1, name: 'Product', savedPrice: 10, addedAt: '', product: null, priceChanged: false };
  beforeEach(() => {
    customer.set(null);
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(),
      { provide: CustomerAuthService, useValue: { customer, restoreSession: async () => {} } }] });
  });
  afterEach(() => TestBed.inject(HttpTestingController).verify());
  function setup() {
    const service = TestBed.inject(WishlistService);
    TestBed.tick();
    return service;
  }
  async function login(service: WishlistService) {
    customer.set({ id: 1 }); TestBed.tick();
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/wishlist').flush({ items: [], csrfToken: 'test-token' });
    await Promise.resolve();
  }
  it('requires login before sending an addition', async () => {
    const service = setup();
    expect(await service.change(1)).toBe(false);
    expect(service.message()).toContain('sign in');
  });
  it('uses CSRF and server snapshots without sending a client price', async () => {
    const service = setup(); await login(service);
    const pending = service.change(1);
    const request = TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/wishlist/items/1');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toBeNull();
    expect(request.request.headers.get('X-Storefront-CSRF')).toBe('test-token');
    request.flush({ items: [line], csrfToken: 'next' });
    expect(await pending).toBe(true);
    expect(service.contains(1)).toBe(true);
  });
  it('ignores old account responses after logout', async () => {
    const service = setup(); await login(service);
    const pending = service.refresh();
    const request = TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/wishlist');
    customer.set(null); TestBed.tick();
    request.flush({ items: [line], csrfToken: 'old' }); await pending;
    expect(service.items()).toEqual([]);
    expect(service.busy()).toBe(false);
  });
  it('retains retry capability after server failure', async () => {
    const service = setup(); await login(service);
    const pending = service.change(1);
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/wishlist/items/1')
      .flush({ message: 'Retry later' }, { status: 503, statusText: 'Unavailable' });
    expect(await pending).toBe(false);
    expect(service.busy()).toBe(false);
    expect(service.message()).toBe('Retry later');
  });
});
