import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { BehaviorSubject, of, NEVER } from 'rxjs';
import { vi } from 'vitest';
import { ProductCatalogComponent } from './product-catalog.component';
import { EcommerceProductsService } from '../services/ecommerce-products.service';
import { EcommerceCategoriesService } from '../services/ecommerce-categories.service';
describe('Listing colour filters', () => {
  let params: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  const navigate = vi.fn(); const list = vi.fn();
  beforeEach(() => {
    params = new BehaviorSubject(convertToParamMap({categoryId:'7'})); navigate.mockReset(); list.mockReset();
    list.mockReturnValue(of({items:[],totalCount:0,page:1,pageSize:20,colourCounts:{Red:12,Blue:4},priceMin:1100,priceMax:2450,priceCounts:{'price-0-1500':9},priceRanges:[{key:'price-0-1500',min:0,max:1500,includesMax:false,count:9}]}));
    TestBed.configureTestingModule({declarations:[ProductCatalogComponent],providers:[
      {provide:ActivatedRoute,useValue:{queryParamMap:params}}, {provide:Router,useValue:{navigate}},
      {provide:EcommerceProductsService,useValue:{list,tags:()=>of([{id:1,name:"Featured",icon:"fa-regular fa-truck-fast"}])}},
      {provide:EcommerceCategoriesService,useValue:{categories:signal([]),load:()=>{}}}
    ]}).overrideComponent(ProductCatalogComponent,{set:{template:''}});
  });
  function setup() { const fixture = TestBed.createComponent(ProductCatalogComponent); fixture.detectChanges(); return fixture.componentInstance; }
  it('passes a search keyword together with other filters and defaults to relevance',()=>{
    const component=setup();params.next(convertToParamMap({search:' yellow cotton ',colours:'Yellow',minPrice:'100'}));
    expect(list).toHaveBeenLastCalledWith(null,1,20,'Yellow',{minPrice:'100',maxPrice:null,priceRanges:null,tags:null,search:'yellow cotton',sort:'relevance'});
    expect(component.selectedSort()).toBe('relevance');expect(component.selectedSearch()).toBe('yellow cotton');
  });
  it('loads tag masters and toggles selections while retaining other filters', () => {
    const component = setup(); expect(component.tagOptions()[0].name).toBe('Featured');
    component.chooseTag(1,new Event('click'));
    expect(navigate).toHaveBeenCalledWith([],expect.objectContaining({queryParams:{tags:'1'},queryParamsHandling:'merge'}));
    params.next(convertToParamMap({categoryId:'7',tags:'1'}));
    expect(list).toHaveBeenLastCalledWith(7,1,20,null,{minPrice:null,maxPrice:null,priceRanges:null,tags:'1',sort:'latest'});
    expect(component.selectedTagOptions().length).toBe(1);
    component.clearTags(new Event('click'));
    expect(navigate).toHaveBeenLastCalledWith([],expect.objectContaining({queryParams:{tags:null},queryParamsHandling:'merge'}));
  });
  it('requests sorting on the server and preserves other filters', () => {
    const component = setup(); component.chooseSort('price-desc');
    expect(navigate).toHaveBeenCalledWith([],expect.objectContaining({queryParams:{sort:'price-desc'},queryParamsHandling:'merge'}));
    params.next(convertToParamMap({categoryId:'7',sort:'price-desc'}));
    expect(list).toHaveBeenLastCalledWith(7,1,20,null,{minPrice:null,maxPrice:null,priceRanges:null,tags:null,sort:'price-desc'});
    expect(component.selectedSort()).toBe('price-desc');
  });
  it('sends exactly one coherent request for a combined URL filter change', () => {
    setup(); list.mockClear();
    params.next(convertToParamMap({categoryId:'8',colours:'Red',tags:'1',sort:'price-asc',minPrice:'25'}));
    expect(list).toHaveBeenCalledTimes(1);
    expect(list).toHaveBeenLastCalledWith(8,1,20,'Red',{minPrice:'25',maxPrice:null,priceRanges:null,tags:'1',sort:'price-asc'});
    params.next(convertToParamMap({categoryId:'8',colours:'Red',tags:'1',sort:'price-asc',minPrice:'25'}));
    expect(list).toHaveBeenCalledTimes(1);
  });
  it('keeps edited price bounds when changing pages or retrying', () => {
    list.mockReturnValue(of({items:[],totalCount:90,page:1,pageSize:20}));
    const component = setup(); component.minimumPrice.set('123');
    component.goToPage(2,new Event('click')); component.retry();
    expect(component.minimumPrice()).toBe('123');
    expect(list).toHaveBeenLastCalledWith(7,2,20,null,{minPrice:null,maxPrice:null,priceRanges:null,tags:null,sort:'latest'});
    component.changePageSize('30');
    expect(list).toHaveBeenLastCalledWith(7,1,30,null,{minPrice:null,maxPrice:null,priceRanges:null,tags:null,sort:'latest'});
  });
  it('shows counts from the full response rather than visible page rows', () => {
    const component = setup(); expect(component.colourCount('Red')).toBe(12); expect(component.colourCount('Blue')).toBe(4); expect(component.colourCount('Green')).toBe(0);
  });
  it('preserves category query parameters while selecting colour families', () => {
    const component = setup(); component.chooseColour('Red');
    expect(navigate).toHaveBeenCalledWith([],expect.objectContaining({queryParams:{colours:'Red'},queryParamsHandling:'merge'}));
  });
  it('sends colour selections to server pagination and resets the page', () => {
    const component = setup(); params.next(convertToParamMap({categoryId:'7',colours:'Red,Blue'}));
    expect(list).toHaveBeenLastCalledWith(7,1,20,'Red,Blue',{minPrice:null,maxPrice:null,priceRanges:null,tags:null,sort:'latest'});
    component.changePageSize('30'); expect(list).toHaveBeenLastCalledWith(7,1,30,'Red,Blue',{minPrice:null,maxPrice:null,priceRanges:null,tags:null,sort:'latest'});
  });
  it('keeps the minimum and maximum slider handles in order', () => {
    const component = setup();
    component.minimumPrice.set('100'); component.maximumPrice.set('500');
    component.slidePrice('700',true); expect(component.minimumPrice()).toBe('500');
    component.slidePrice('200',false); expect(component.maximumPrice()).toBe('500');
    component.clearPrice(); expect(component.priceSliderMin()).toBe(1100); expect(component.priceSliderMax()).toBe(2450);
    expect(component.priceSliderPercent(1100)).toBe(0);expect(component.priceSliderPercent(2450)).toBe(100);
    expect(component.priceRanges()[0].label).toBe('Below ₹1,500');
  });  it('validates typed min/max before changing the URL', () => {
    const component = setup(); component.minimumPrice.set('100'); component.maximumPrice.set('50'); component.applyPrice();
    expect(component.priceError()).toContain('valid'); expect(navigate).not.toHaveBeenCalled();
    component.maximumPrice.set('200'); component.applyPrice();
    expect(navigate).toHaveBeenCalledWith([],expect.objectContaining({queryParams:{minPrice:'100',maxPrice:'200',priceRanges:null}}));
  });
  it('passes URL price selections into server paging and displays counts', () => {
    const component = setup(); params.next(convertToParamMap({categoryId:'7',minPrice:'25',maxPrice:'50'}));
    expect(list).toHaveBeenLastCalledWith(7,1,20,null,{minPrice:'25',maxPrice:'50',priceRanges:null,tags:null,sort:'latest'});
    expect(component.minimumPrice()).toBe('25'); expect(component.maximumPrice()).toBe('50'); expect(component.priceCount('price-0-1500')).toBe(9);
  });
  it('uses predefined bucket selections and clears manual ranges', () => {
    const component = setup(); component.choosePrice('price-0-1500');
    expect(navigate).toHaveBeenCalledWith([],expect.objectContaining({queryParams:{priceRanges:'price-0-1500',minPrice:null,maxPrice:null}}));
    component.clearPrice(); expect(navigate).toHaveBeenLastCalledWith([],expect.objectContaining({queryParams:{priceRanges:null,minPrice:null,maxPrice:null}}));
  });  it('searches colour options and clears selections', () => {
    const component = setup(); component.colourSearch.set('red'); expect(component.shownColours().map(x=>x.name)).toEqual(['Red']);
    component.clearColours(); expect(navigate).toHaveBeenCalledWith([],expect.objectContaining({queryParams:{colours:null},queryParamsHandling:'merge'}));
  });
});

describe('Catalog pagination requests', () => {
  it('ignores duplicate native and template dropdown events while a request is pending', () => {
    const list = vi.fn(() => NEVER);
    TestBed.configureTestingModule({providers:[
      {provide:ActivatedRoute,useValue:{queryParamMap:of(convertToParamMap({}))}},
      {provide:Router,useValue:{navigate:vi.fn()}},
      {provide:EcommerceProductsService,useValue:{list,tags:()=>of([{id:1,name:"Featured",icon:"fa-regular fa-truck-fast"}])}},
      {provide:EcommerceCategoriesService,useValue:{load:vi.fn(),categories:signal([])}}
    ]});
    const component = TestBed.runInInjectionContext(() => new ProductCatalogComponent());
    expect(list).toHaveBeenCalledTimes(1);
    expect(component.pageSize()).toBe(20);
    expect(component.pageSizes).toEqual([20,30]);
    component.changePageSize('30');
    component.changePageSize('30');
    expect(list).toHaveBeenCalledTimes(2);
    expect(list).toHaveBeenLastCalledWith(null,1,30,null,{minPrice:null,maxPrice:null,priceRanges:null,tags:null,sort:'latest'});
    component.changePageSize('20');
    component.changePageSize('20');
    expect(list).toHaveBeenCalledTimes(3);
    component.changePageSize('99');
    component.changePageSize('3');
    expect(list).toHaveBeenCalledTimes(3);
  });
});
