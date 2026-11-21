import { ProductActivityService, ProductActivity } from '../../shared/services/product-activity.service';
import { of } from 'rxjs';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, RouterModule } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { ProductDetailsComponent } from './product-details.component';
import { TemplateRuntimeService } from '../../shared/services/template-runtime.service';

const product = {id:7,name:'Saved saree',code:'SKU7',slug:'saved-saree',shortDescription:'Cotton weave',fullDescription:'<p>Saved description</p>',
  currentPrice:125,stockCount:3,colour:'#DC143C',size:'S',unit:'Piece',categories:[],
  dimensions:[{dimensionType:'height',measurementValue:1.25,dimensionUnit:'m'}],tags:[{id:1,name:'Featured',icon:'fa-star'}],
  files:[{id:1,name:'Front',contentType:'image/jpeg',isDefault:false,url:'/front.jpg'},{id:2,name:'Default',contentType:'image/jpeg',isDefault:true,url:'/default.jpg'},{id:3,name:'Video',contentType:'video/mp4',isDefault:false,url:'/video.mp4'}]};

describe('Live product details', () => {
  let activity:ProductActivity|null;
  let opens:number[];
  let params:BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  beforeEach(() => {
    activity=null;opens=[];
    params = new BehaviorSubject(convertToParamMap({productId:'7'}));
    TestBed.configureTestingModule({declarations:[ProductDetailsComponent],imports:[CommonModule,RouterModule],schemas:[NO_ERRORS_SCHEMA],providers:[
      {provide:ProductActivityService,useValue:{open:(id:number)=>{opens.push(id);return of(activity);}}},
      provideRouter([]),provideHttpClient(),provideHttpClientTesting(),{provide:ActivatedRoute,useValue:{queryParamMap:params}},
      {provide:TemplateRuntimeService,useValue:{load:async()=>{},mount:()=>{},unmount:()=>{}}},
    ]});
  });
  afterEach(() => TestBed.inject(HttpTestingController).verify());
  async function setup(overrides = {}) {
    const fixture = TestBed.createComponent(ProductDetailsComponent); fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/products/7').flush({...product,...overrides});
    await fixture.whenStable(); fixture.detectChanges(); return fixture;
  }
  it('uses linked colours and sizes, preferring matching attributes without duplicate choices', async () => {
    const fixture = await setup({variants:[
      {id:8,name:'Blue L',code:'8',colour:'#0000FF',size:'L'},
      {id:9,name:'Blue S',code:'9',colour:'#0000FF',size:'S'}]});
    expect(fixture.componentInstance.variantOptions('colour').map(x=>x.id)).toEqual([7,9]);
    expect(fixture.componentInstance.variantOptions('size').map(x=>x.size)).toEqual(['S','L']);
    expect(fixture.nativeElement.querySelectorAll('.variant-swatches a').length).toBe(2);
    expect(fixture.nativeElement.querySelector('.detail-demo-variations')).toBeNull();
  });
  it('hides absent colour and size options', async () => {
    const fixture = await setup({colour:null,size:null,variants:[]});
    expect(fixture.nativeElement.querySelector('.variant-field')).toBeNull();
  });
  it('renders saved custom values and links matching family combinations',async()=>{
    const ram=(valueId:number)=>({attributeId:1,name:'RAM',valueId,value:valueId+'GB'});
    const fixture=await setup({customAttributes:[ram(6)],variants:[{...product,id:8,customAttributes:[ram(9)]}]});
    expect(fixture.nativeElement.textContent).toContain('RAM: 6GB');
    expect(fixture.nativeElement.textContent).toContain('9GB');
    expect(fixture.componentInstance.customAttributeOptions(1).map(x=>x.id)).toEqual([7,8]);
    expect(fixture.nativeElement.querySelector('a[aria-label="RAM: 9GB"]').getAttribute('href')).toContain('productId=8');
  });
  it('shows only API-qualified activity using configured windows',async()=>{
    activity={soldQuantity:10,viewerCount:5,showSales:true,showViewers:true,salesWindowHours:10,viewerWindowMinutes:5};
    const fixture=await setup();
    expect(fixture.nativeElement.textContent).toContain('10 products sold in last 10 hours');
    expect(fixture.nativeElement.textContent).toContain('5 people viewed this in the last 5 minutes');
    fixture.componentInstance.retry();
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/products/7').flush(product);
    expect(opens).toEqual([7]);
  });
  it('hides badges below the thresholds and when activity fails',async()=>{
    activity={soldQuantity:9,viewerCount:4,showSales:false,showViewers:false,salesWindowHours:10,viewerWindowMinutes:5};
    const fixture=await setup();
    expect(fixture.nativeElement.querySelector('.product-activity')).toBeNull();
  });
  it('shows the actual savings only for a lower effective offer price', async () => {
    const fixture = await setup({price:100,currentPrice:80});
    expect(fixture.componentInstance.discountLabel()).toBe('Save 20%');
    expect(fixture.nativeElement.querySelector('.detail-live-price .rbt-offer-badge')?.textContent).toBe('Save 20%');
  });
  it('hides the savings badge without an offer', async () => {
    const fixture = await setup({price:100,currentPrice:100});
    expect(fixture.componentInstance.discountLabel()).toBeNull();
    expect(fixture.nativeElement.querySelector('.detail-live-price .rbt-offer-badge')).toBeNull();
    expect(fixture.nativeElement.querySelector('.live-offer-countdown')).toBeNull();
  });
  it('shows a timer only when the API supplies an active dated offer deadline', async () => {
    const fixture = await setup({scheduledOfferEndsAt:new Date(Date.now()+86400000).toISOString()});
    expect(fixture.componentInstance.offerTimer()).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.live-offer-countdown')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.live-offer-countdown')?.hasAttribute('data-date')).toBe(false);
  });
  it('renders saved data, dimensions and the default image using the homepage header', async () => {
    const fixture = await setup(); const element:HTMLElement = fixture.nativeElement;
    expect(element.textContent).toContain('Saved saree'); expect(element.textContent).toContain('Cotton weave');
    expect(element.textContent).toContain('Saved description'); expect(element.textContent).toContain('1.25 m');
    expect(element.querySelector('.detail-main-media img')?.getAttribute('src')).toBe('/default.jpg');
    expect(element.querySelector('app-header-navigation')?.getAttribute('variant')).toBe('home');
    expect(element.querySelector('app-add-to-cart')).not.toBeNull();
    expect(element.querySelector('.rbt-single-product-content')).not.toBeNull();
    expect(element.querySelector('#rbt-single-productTab')).not.toBeNull();
    expect(element.querySelector('.col-xl-7')).not.toBeNull();
    expect(element.textContent).toContain('Immersive visuals');
    expect(element.querySelector('.detail-demo-variations')).toBeNull();
    expect(element.querySelector('.rbt-single-nav')).not.toBeNull();
    for (const kind of ['quickviewModal','popup-cartModal','quickviewSizeGuideModal','findstoreModal']) {
      expect(element.querySelector('app-template-overlays[kind="' + kind + '"]')).not.toBeNull();
    }
  });
  it('supports video selection and failed-image fallback', async () => {
    const fixture = await setup(); const component = fixture.componentInstance;
    component.selectMedia(component.media().find(x=>x.id===3)!); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('video').getAttribute('src')).toBe('/video.mp4');
    component.mediaFailed(component.selectedMedia()!); fixture.detectChanges();
    expect(component.selectedMedia()?.id).toBe(2);
    component.mediaFailed(component.selectedMedia()!); component.mediaFailed(component.selectedMedia()!); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No image available');
  });
  it('cancels stale requests on product navigation and shows missing products', async () => {
    const fixture = TestBed.createComponent(ProductDetailsComponent); fixture.detectChanges();
    const first = TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/products/7');
    params.next(convertToParamMap({productId:'8'})); expect(first.cancelled).toBe(true);
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/products/8').flush({}, {status:404,statusText:'Not Found'});
    await fixture.whenStable(); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('no longer available');
  });
  it('rejects invalid product links without HTTP requests', async () => {
    params.next(convertToParamMap({productId:'invalid'}));
    const fixture = TestBed.createComponent(ProductDetailsComponent); fixture.detectChanges(); await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Select a product');
    TestBed.inject(HttpTestingController).expectNone(request=>request.url.includes('/products/'));
  });
});
