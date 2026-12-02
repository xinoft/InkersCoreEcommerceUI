import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting,HttpTestingController } from '@angular/common/http/testing';
import { ProductPagePresentationComponent } from './product-page-presentation.component';

describe('Product listing presentation',()=>{
  const item={id:'one',imageUrl:'/square.png',heading:'Sarees',description:'New collection',priceText:'₹599',previousPriceText:'₹799',buttonText:'Shop now',url:'/products?categoryId=1'};
  beforeEach(()=>TestBed.configureTestingModule({imports:[ProductPagePresentationComponent],providers:[provideHttpClient(),provideHttpClientTesting()]}));
  afterEach(()=>TestBed.inject(HttpTestingController).verify());
  it('renders published content with a square tile and the configured destination',()=>{
    const fixture=TestBed.createComponent(ProductPagePresentationComponent);
    const tiles=Array.from({length:8},(_,index)=>({...item,id:String(index)}));
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/product-page').flush({bannerEnabled:true,tilesEnabled:true,banner:item,tiles});
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.listing-banner h2').textContent).toContain('Sarees');
    const banner=fixture.nativeElement.querySelector('a.listing-banner');
    expect(banner.getAttribute('href')).toBe(item.url);
    expect(banner.querySelector('img').getAttribute('src')).toBe(item.imageUrl);
    expect(banner.querySelector('a,button')).toBeNull();
    expect(banner.textContent).not.toContain('Shop now');
    const tile=fixture.nativeElement.querySelector('.listing-category img');
    expect(tile.getAttribute('width')).toBe('390');expect(tile.getAttribute('height')).toBe('390');
    expect(fixture.nativeElement.querySelectorAll('.listing-category').length).toBe(8);
    expect(fixture.nativeElement.textContent).toContain('₹599');
  });
  it('hides an incomplete category row even when enabled',()=>{
    const fixture=TestBed.createComponent(ProductPagePresentationComponent);
    const tiles=Array.from({length:7},(_,index)=>({...item,id:String(index)}));
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/product-page').flush({bannerEnabled:false,tilesEnabled:true,banner:null,tiles});
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.listing-category-grid')).toBeNull();
  });
  it('shows neither section when disabled even with stored content',()=>{
    const fixture=TestBed.createComponent(ProductPagePresentationComponent);
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/product-page').flush({bannerEnabled:false,tilesEnabled:false,banner:item,tiles:[item]});
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.listing-banner')).toBeNull();
    expect(fixture.nativeElement.querySelector('.listing-category-grid')).toBeNull();
  });
  it('shows no demo content when configuration is unavailable',()=>{
    const fixture=TestBed.createComponent(ProductPagePresentationComponent);
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/product-page').flush({}, {status:503,statusText:'Unavailable'});
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('section')).toBeNull();
  });
});
