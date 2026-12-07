import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { STOREFRONT_API_ORIGIN, storefrontApiInterceptor } from './storefront-api.interceptor';

describe('Storefront API origin', () => {
  function configure(origin: string) {
    TestBed.configureTestingModule({ providers: [
      provideHttpClient(withInterceptors([storefrontApiInterceptor])),
      provideHttpClientTesting(),
      { provide: STOREFRONT_API_ORIGIN, useValue: origin },
    ] });
    return { http: TestBed.inject(HttpClient), requests: TestBed.inject(HttpTestingController) };
  }

  it('uses the same-origin proxy during local development', () => {
    const { http, requests } = configure('');
    http.get('/api/ecommerce/cart').subscribe();
    const request = requests.expectOne('/api/ecommerce/cart');
    expect(request.request.withCredentials).toBe(false);
    request.flush({});
    requests.verify();
  });

  it('preserves query parameters and credentials for the production API', () => {
    const { http, requests } = configure('https://api.hugzy.in');
    http.get('/api/ecommerce/products', { params: { search: 'cotton saree' } }).subscribe();
    const request = requests.expectOne('https://api.hugzy.in/api/ecommerce/products?search=cotton%20saree');
    expect(request.request.withCredentials).toBe(true);
    request.flush({});
    requests.verify();
  });

  it('preserves checkout mutation body, method and CSRF header', () => {
    const { http, requests } = configure('https://api.hugzy.in');
    const body = { operationId: 'test', addressId: 1 };
    http.post('/api/ecommerce/payments/razorpay', body, { headers: { 'X-Storefront-CSRF': 'test-csrf' } }).subscribe();
    const request = requests.expectOne('https://api.hugzy.in/api/ecommerce/payments/razorpay');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(body);
    expect(request.request.headers.get('X-Storefront-CSRF')).toBe('test-csrf');
    expect(request.request.withCredentials).toBe(true);
    request.flush({});
    requests.verify();
  });

  it('does not route unrelated or explicitly external requests to the storefront', () => {
    const { http, requests } = configure('https://api.hugzy.in');
    for (const url of ['/assets/config.json', '/api/ecommerce-other/cart', 'https://example.test/api/ecommerce/cart']) {
      http.get(url).subscribe();
      const request = requests.expectOne(url);
      expect(request.request.withCredentials).toBe(false);
      request.flush({});
    }
    requests.verify();
  });
});
