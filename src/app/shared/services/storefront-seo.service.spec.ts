import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NavigationEnd, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { StorefrontSeoMetadata, StorefrontSeoService } from './storefront-seo.service';

describe('Route SEO metadata', () => {
  let events: Subject<NavigationEnd>;
  let router: { url: string; events: Subject<NavigationEnd> };
  let http: HttpTestingController;
  const metadata = (title: string): StorefrontSeoMetadata => ({ title, description: title + ' description', canonicalUrl: 'https://hugzy.in/contact',
    robots: 'index,follow', siteName: 'Hugzy Weaves', imageUrl: 'https://hugzy.in/share.jpg', ogType: 'website', googleVerification: 'verify-token', structuredData: '[{"@type":"Organization"}]', statusCode: 200 });
  beforeEach(() => {
    events = new Subject(); router = { url: '/', events };
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: Router, useValue: router }] });
    TestBed.inject(StorefrontSeoService); http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    http.verify();
    document.querySelectorAll('link[rel="canonical"], #storefront-structured-data, meta[name="google-site-verification"], meta[property^="og:"], meta[name^="twitter:"]').forEach(node => node.remove());
    events.complete();
  });
  function navigate(url: string): void { router.url = url; events.next(new NavigationEnd(1, url, url)); }
  it('replaces unique metadata on route changes and removes absent optional fields', () => {
    navigate('/contact'); http.expectOne(request => request.params.get('url') === '/contact').flush(metadata('Contact title'));
    expect(document.title).toBe('Contact title'); expect(document.querySelector('meta[property="og:image"]')).not.toBeNull();
    navigate('/account'); http.expectOne(request => request.params.get('url') === '/account').flush({ ...metadata('My account'), robots: 'noindex,follow', imageUrl: '', googleVerification: '', structuredData: '[]' });
    expect(document.querySelector('meta[property="og:image"]')).toBeNull(); expect(document.getElementById('storefront-structured-data')).toBeNull();
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toContain('noindex');
    expect(document.querySelectorAll('link[rel="canonical"]').length).toBe(1);
  });
  it('cancels stale requests and does not leak one product title onto another route', () => {
    navigate('/product-details?productId=1'); const first = http.expectOne(request => request.params.get('url')?.includes('productId=1') === true);
    navigate('/contact'); expect(first.cancelled).toBe(true);
    http.expectOne(request => request.params.get('url') === '/contact').flush(metadata('Contact us'));
    expect(document.title).toBe('Contact us');
  });
  it('keeps safe noindex defaults if the metadata service is unavailable', () => {
    navigate('/checkout'); http.expectOne(request => request.params.get('url') === '/checkout').flush({}, { status: 503, statusText: 'Unavailable' });
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toContain('noindex');
    expect(document.querySelector('link[rel="canonical"]')).toBeNull();
  });
});
