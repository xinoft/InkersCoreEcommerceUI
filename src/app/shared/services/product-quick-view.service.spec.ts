import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ProductQuickViewService } from './product-quick-view.service';
import { RecentlyViewedService } from './recently-viewed.service';
import { StorefrontProduct } from '../models/storefront-product';

describe('Selected product quick view', () => {
  beforeEach(() => {
    localStorage.removeItem('inkers.recently-viewed.v1');
    TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
  });
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    localStorage.removeItem('inkers.recently-viewed.v1');
  });
  const product = (id:number) => ({id,name:'Card '+id,files:[],categories:[]} as unknown as StorefrontProduct);
  const activity = {soldQuantity:0,viewerCount:6,showSales:false,showViewers:true,salesWindowHours:10,viewerWindowMinutes:5};

  it('uses the clicked card immediately and replaces it with complete detail', () => {
    const quick = TestBed.inject(ProductQuickViewService);
    quick.open(product(7));
    expect(quick.selected()?.id).toBe(7);
    TestBed.tick();
    expect(quick.state().product?.name).toBe('Card 7');
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/products/7').flush({...product(7),name:'Full detail'});
    expect(quick.state().product?.name).toBe('Full detail');
    expect(TestBed.inject(RecentlyViewedService).ids()).toEqual([7]);
    const request = TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/products/7/activity');
    expect(request.request.method).toBe('POST');
    request.flush(activity);
    expect(quick.state().activity).toEqual(activity);
  });

  it('cancels stale details when a different product opens', () => {
    const quick = TestBed.inject(ProductQuickViewService);
    quick.open(product(7)); TestBed.tick();
    const stale = TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/products/7');
    quick.open(product(8)); TestBed.tick();
    expect(stale.cancelled).toBe(true);
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/products/8').flush(product(8));
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/products/8/activity').flush(activity);
    expect(quick.state().product?.id).toBe(8);
  });

  it('retains the selected card when detail refresh fails', () => {
    const quick = TestBed.inject(ProductQuickViewService);
    quick.open(product(7)); TestBed.tick();
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/products/7').flush({}, {status:503,statusText:'Unavailable'});
    expect(quick.state().product?.id).toBe(7);
    expect(quick.state().error).toContain('Unable to refresh');
    expect(quick.state().loading).toBe(false);
    expect(TestBed.inject(RecentlyViewedService).ids()).toEqual([]);
    TestBed.inject(HttpTestingController).expectNone('/api/ecommerce/products/7/activity');
  });
  it('does not retain an old viewer count when reopening and handles activity failures silently', () => {
    const quick = TestBed.inject(ProductQuickViewService);
    const item = product(7);
    const http = TestBed.inject(HttpTestingController);
    quick.open(item); TestBed.tick();
    http.expectOne('/api/ecommerce/products/7').flush(item);
    http.expectOne('/api/ecommerce/products/7/activity').flush(activity);
    quick.open(item); TestBed.tick();
    expect(quick.state().activity).toBeNull();
    http.expectOne('/api/ecommerce/products/7').flush(item);
    http.expectOne('/api/ecommerce/products/7/activity').flush({}, { status: 503, statusText: 'Unavailable' });
    expect(quick.state().activity).toBeNull();
    expect(quick.state().error).toBe('');
  });
});
