import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { SocialLinksService } from './social-links.service';

describe('Storefront social links', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] }));
  afterEach(() => TestBed.inject(HttpTestingController).verify());
  it('shares one request and renders only configured platforms in their established order', () => {
    const service = TestBed.inject(SocialLinksService);
    expect(TestBed.inject(SocialLinksService)).toBe(service);
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/social-links').flush([
      { platform: 'instagram', url: 'https://instagram.com/hugzy' }, { platform: 'x', url: '' },
      { platform: 'whatsapp', url: 'https://wa.me/918590152332' }, { platform: 'unknown', url: 'https://example.com' }
    ]);
    expect(service.links().map(link => link.platform)).toEqual(['whatsapp', 'instagram']);
  });
  it('hides invalid destinations and duplicates', () => {
    const service = TestBed.inject(SocialLinksService);
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/social-links').flush([
      { platform: 'x', url: 'javascript:alert(1)' }, { platform: 'youtube', url: 'http://youtube.com' },
      { platform: 'instagram', url: 'https://instagram.com/hugzy' }, { platform: 'instagram', url: 'https://instagram.com/other' }
    ]);
    expect(service.links()).toHaveLength(1);
  });
  it('keeps the social section empty when the API is unavailable', () => {
    const service = TestBed.inject(SocialLinksService);
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/social-links').flush({}, { status: 503, statusText: 'Unavailable' });
    expect(service.links()).toEqual([]);
  });
});
