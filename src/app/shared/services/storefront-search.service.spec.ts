import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { StorefrontSearchService } from './storefront-search.service';

describe('Storefront search history service',()=>{
  it('merges guest history with the signed-in account using its server token',()=>{
    TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
    const service=TestBed.inject(StorefrontSearchService),http=TestBed.inject(HttpTestingController);
    let result:string[]=[];service.context().subscribe(context=>result=context.recent);
    http.expectOne('/api/ecommerce/search/context').flush({recent:['guest'],popular:[],products:[],isSignedIn:true,isTrending:false,csrfToken:'token'});
    const sync=http.expectOne('/api/ecommerce/search/sync');expect(sync.request.headers.get('X-Storefront-CSRF')).toBe('token');sync.flush(['guest','account']);
    expect(result).toEqual(['guest','account']);http.verify();
  });

  it('does not record suggestion keystrokes and records a submitted term with CSRF',()=>{
    TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
    const service=TestBed.inject(StorefrontSearchService),http=TestBed.inject(HttpTestingController);
    service.context().subscribe();http.expectOne('/api/ecommerce/search/context').flush({recent:[],popular:[],products:[],isSignedIn:false,isTrending:false,csrfToken:'token'});
    service.suggestions('cot').subscribe();http.expectOne('/api/ecommerce/search/suggestions?keyword=cot').flush({items:[]});http.expectNone('/api/ecommerce/search/history');
    service.record('cotton');const record=http.expectOne('/api/ecommerce/search/history');expect(record.request.method).toBe('POST');expect(record.request.body.keyword).toBe('cotton');record.flush(['cotton']);http.verify();
  });
});
