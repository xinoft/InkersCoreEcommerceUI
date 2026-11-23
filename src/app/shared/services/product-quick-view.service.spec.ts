import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ProductQuickViewService } from './product-quick-view.service';
import { StorefrontProduct } from '../models/storefront-product';

describe('Selected product quick view', () => {
  beforeEach(() => TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]}));
  afterEach(() => TestBed.inject(HttpTestingController).verify());
  const product = (id:number) => ({id,name:'Card '+id,files:[],categories:[]} as unknown as StorefrontProduct);

  it('uses the clicked card immediately and replaces it with complete detail', () => {
    const quick = TestBed.inject(ProductQuickViewService);
    quick.open(product(7));
    expect(quick.selected()?.id).toBe(7);
    TestBed.tick();
    expect(quick.state().product?.name).toBe('Card 7');
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/products/7').flush({...product(7),name:'Full detail'});
    expect(quick.state().product?.name).toBe('Full detail');
  });

  it('cancels stale details when a different product opens', () => {
    const quick = TestBed.inject(ProductQuickViewService);
    quick.open(product(7)); TestBed.tick();
    const stale = TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/products/7');
    quick.open(product(8)); TestBed.tick();
    expect(stale.cancelled).toBe(true);
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/products/8').flush(product(8));
    expect(quick.state().product?.id).toBe(8);
  });

  it('retains the selected card when detail refresh fails', () => {
    const quick = TestBed.inject(ProductQuickViewService);
    quick.open(product(7)); TestBed.tick();
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/products/7').flush({}, {status:503,statusText:'Unavailable'});
    expect(quick.state().product?.id).toBe(7);
    expect(quick.state().error).toContain('Unable to refresh');
    expect(quick.state().loading).toBe(false);
  });
});
