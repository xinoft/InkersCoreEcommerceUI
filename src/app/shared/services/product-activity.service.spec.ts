import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController,provideHttpClientTesting } from '@angular/common/http/testing';
import { ProductActivityService } from './product-activity.service';
describe('Product activity transport',()=>{
 beforeEach(()=>TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]}));
 afterEach(()=>TestBed.inject(HttpTestingController).verify());
 it('records an opening with cookies and no client-supplied identities or counts',()=>{
  TestBed.inject(ProductActivityService).open(7).subscribe();
  const request=TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/products/7/activity');
  expect(request.request.method).toBe('POST');expect(request.request.body).toEqual({});expect(request.request.withCredentials).toBe(true);request.flush({showSales:false,showViewers:false});
 });
 it('refreshes counts using a read-only request',()=>{
  TestBed.inject(ProductActivityService).read(7).subscribe();
  const request=TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/products/7/activity');expect(request.request.method).toBe('GET');request.flush({showSales:false,showViewers:false});
 });
 it('allows the product to load when optional telemetry fails',()=>{
  TestBed.inject(ProductActivityService).open(7).subscribe(result=>expect(result).toBeNull());
  TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/products/7/activity').flush({}, {status:500,statusText:'Failure'});
 });
});
