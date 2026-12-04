import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { EcommerceProductsService } from './ecommerce-products.service';

describe('Public catalog HTTP adapter', () => {
  beforeEach(() => TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]}));
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('defaults to twenty products for a listing request', () => {
    TestBed.inject(EcommerceProductsService).list(null).subscribe();
    const request=TestBed.inject(HttpTestingController).expectOne(value=>value.url==='/api/ecommerce/products');
    expect(request.request.params.get('pageSize')).toBe('20');
    request.flush({items:[],totalCount:0,page:1,pageSize:20});
  });

  it('sends combined filters, sort order and pagination to the server', () => {
    TestBed.inject(EcommerceProductsService).list(7,2,3,'Red',{minPrice:'0',maxPrice:'100',tags:'1,3',sort:'price-desc'}).subscribe();
    const request = TestBed.inject(HttpTestingController).expectOne(value => value.url === '/api/ecommerce/products');
    expect(request.request.method).toBe('GET');
    for (const [key,value] of Object.entries({categoryId:'7',page:'2',pageSize:'3',colours:'Red',minPrice:'0',maxPrice:'100',tags:'1,3',sort:'price-desc'})) {
      expect(request.request.params.get(key)).toBe(value);
    }
    request.flush({items:[],totalCount:0,page:2,pageSize:3});
  });

  it('omits cleared filters and cancels a stale page request on unsubscribe', () => {
    const subscription = TestBed.inject(EcommerceProductsService).list(null,1,3,null,{tags:null,sort:'latest'}).subscribe();
    const request = TestBed.inject(HttpTestingController).expectOne(value => value.url === '/api/ecommerce/products');
    expect(request.request.params.has('tags')).toBe(false);
    expect(request.request.params.has('categoryId')).toBe(false);
    subscription.unsubscribe();
    expect(request.cancelled).toBe(true);
  });

  it('reads labels and icons from the public master endpoint', () => {
    const tags = [{id:1,name:'Featured',icon:'fa-regular fa-truck-fast'}];
    TestBed.inject(EcommerceProductsService).tags().subscribe(result => expect(result).toEqual(tags));
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/product-tags').flush(tags);
  });
});
