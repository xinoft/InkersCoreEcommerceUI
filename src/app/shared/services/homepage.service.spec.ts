import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting,HttpTestingController } from '@angular/common/http/testing';
import { HomepageService } from './homepage.service';

describe('Public homepage configuration',()=>{
  beforeEach(()=>TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]}));
  afterEach(()=>TestBed.inject(HttpTestingController).verify());
  it('reads the saved layout and ordered slides without admin credentials',()=>{
    const expected={designId:1,isCustomized:true,slides:[]};
    TestBed.inject(HomepageService).read().subscribe(value=>expect(value).toEqual(expected));
    const request=TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/homepage');
    expect(request.request.headers.has('Authorization')).toBe(false);request.flush(expected);
  });
  it('falls back to the template if homepage configuration is unavailable',()=>{
    TestBed.inject(HomepageService).read().subscribe(value=>expect(value).toBeNull());
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/homepage').flush({}, {status:503,statusText:'Unavailable'});
  });
});
