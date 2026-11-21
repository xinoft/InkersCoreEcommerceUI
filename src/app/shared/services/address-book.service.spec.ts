import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AddressBookService } from './address-book.service';
const address = { name: 'Test User', phone: '1234567890', line1: 'Test street', line2: '', line3: '', pincode: '123456', countryId: null, stateId: null, cityId: null };

describe('Account address HTTP operations', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] }));
  afterEach(() => TestBed.inject(HttpTestingController).verify());
  async function ready() {
    const service = TestBed.inject(AddressBookService);
    const pending = service.read();
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/addresses').flush({ addresses: [], defaultId: null, csrfToken: 'csrf-address' });
    await pending; return service;
  }
  it('obtains CSRF before adding an address and sends the entered fields', async () => {
    const service = TestBed.inject(AddressBookService);
    const pending = service.save(address);
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/ecommerce/addresses').flush({ addresses: [], defaultId: null, csrfToken: 'new-token' });
    await Promise.resolve(); await Promise.resolve();
    const request = http.expectOne('/api/ecommerce/addresses');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(address);
    expect(request.request.headers.get('X-Storefront-CSRF')).toBe('new-token');
    request.flush(null); await pending;
  });
  it('updates the selected saved address rather than creating another', async () => {
    const service = await ready(); const pending = service.save(address, 42);
    const request = TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/addresses/42');
    expect(request.request.method).toBe('PUT'); expect(request.request.body).toEqual(address);
    expect(request.request.headers.get('X-Storefront-CSRF')).toBe('csrf-address');
    request.flush(null); await pending;
  });
  it('removes only the selected address with CSRF protection', async () => {
    const service = await ready(); const pending = service.remove(42);
    const request = TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/addresses/42');
    expect(request.request.method).toBe('DELETE'); expect(request.request.headers.get('X-Storefront-CSRF')).toBe('csrf-address');
    request.flush(null); await pending;
  });
  it('selects a default using the dedicated protected endpoint', async () => {
    const service = await ready(); const pending = service.setDefault(42);
    const request = TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/addresses/42/default');
    expect(request.request.method).toBe('PUT'); expect(request.request.headers.get('X-Storefront-CSRF')).toBe('csrf-address');
    request.flush(null); await pending;
  });
  it('propagates a rejected mutation and allows a subsequent retry', async () => {
    const service = await ready(); const pending = service.remove(42);
    const rejected = expect(pending).rejects.toMatchObject({status: 404});
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/addresses/42').flush({message:'Address not found'}, {status:404,statusText:'Not Found'});
    await rejected;
    const retry = service.remove(43);
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/addresses/43').flush(null); await retry;
  });
});
