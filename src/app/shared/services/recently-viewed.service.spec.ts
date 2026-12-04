import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RecentlyViewedService } from './recently-viewed.service';

describe('Recently viewed history', () => {
  const key = 'inkers.recently-viewed.v1';

  beforeEach(() => {
    localStorage.removeItem(key);
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  });
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    localStorage.removeItem(key);
  });

  it('restores unique valid identifiers and retains five prior items plus the current product', () => {
    localStorage.setItem(key, JSON.stringify([1, 1, -1, '2', 2, 3, 4, 5, 6, 7]));
    const service = TestBed.inject(RecentlyViewedService);
    expect(service.ids()).toEqual([1, 2, 3, 4, 5, 6]);
    service.record(4);
    service.record(8);
    expect(service.ids()).toEqual([8, 4, 1, 2, 3, 5]);
    expect(JSON.parse(localStorage.getItem(key)!)).toEqual(service.ids());
  });

  it('handles malformed storage without blocking browsing', () => {
    localStorage.setItem(key, 'invalid JSON');
    const service = TestBed.inject(RecentlyViewedService);
    expect(service.ids()).toEqual([]);
    service.record(0);
    service.record(10);
    expect(service.ids()).toEqual([10]);
  });

  it('returns up to five current products in history order, skipping unavailable items', () => {
    const service = TestBed.inject(RecentlyViewedService);
    const http = TestBed.inject(HttpTestingController);
    const results: number[][] = [];
    service.load([6, 5, 4, 3, 2, 1]).subscribe(state => results.push(state.items.map(p => p.id)));
    for (const id of [1, 2, 3, 4, 6]) http.expectOne('/api/ecommerce/products/' + id).flush({ id, currentPrice: 100 });
    http.expectOne('/api/ecommerce/products/5').flush({}, { status: 404, statusText: 'Not Found' });
    expect(results).toEqual([[], [6, 4, 3, 2, 1]]);
  });

  it('never returns more than five products', () => {
    const service = TestBed.inject(RecentlyViewedService);
    const http = TestBed.inject(HttpTestingController);
    let ids: number[] = [];
    service.load([6, 5, 4, 3, 2, 1]).subscribe(state => ids = state.items.map(p => p.id));
    for (const id of [1, 2, 3, 4, 5, 6]) http.expectOne('/api/ecommerce/products/' + id).flush({ id });
    expect(ids).toEqual([6, 5, 4, 3, 2]);
  });
});
