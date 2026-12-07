import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, Subject } from 'rxjs';
import { StorefrontSearchComponent } from './storefront-search.component';
import { StorefrontSearchService } from '../services/storefront-search.service';
import { EcommerceCategoriesService } from '../services/ecommerce-categories.service';

describe('Storefront search popup',()=>{
  const product={id:7,name:'Kanchi cotton',code:'HUG7',currentPrice:1200,files:[],stockCount:1,categories:[]};
  function setup(trending=true){
    const api={context:vi.fn(()=>of({recent:['cotton'],popular:['saree'],products:[product],isTrending:trending,isSignedIn:false})),suggestions:vi.fn(()=>of({items:[product]})),record:vi.fn(),clear:vi.fn(()=>of(undefined))};
    TestBed.configureTestingModule({imports:[StorefrontSearchComponent],providers:[provideRouter([]),{provide:StorefrontSearchService,useValue:api},{provide:EcommerceCategoriesService,useValue:{categories:signal([{id:1,name:'Cotton sarees',children:[]}]),load:vi.fn()}}]});
    const fixture=TestBed.createComponent(StorefrontSearchComponent);fixture.detectChanges();
    return {fixture,api};
  }

  it('puts recent searches before popular searches and genuine trending cards',()=>{
    const {fixture}=setup();const headings=Array.from(fixture.nativeElement.querySelectorAll('h3')).map((x:any)=>x.textContent);
    expect(headings).toEqual(['Recent searches','Popular searches','Trending Products']);
    expect(fixture.nativeElement.textContent).not.toContain('Samsung');
  });

  it('labels the fallback as recently added and clears only recent searches',()=>{
    const {fixture,api}=setup(false);expect(fixture.nativeElement.textContent).toContain('Recently Added Products');
    fixture.componentInstance.clearHistory();fixture.detectChanges();
    expect(api.clear).toHaveBeenCalled();expect(fixture.nativeElement.textContent).not.toContain('Recent searches');
    expect(fixture.nativeElement.textContent).toContain('Popular searches');
  });

  it('records explicit search submissions and routes to relevance-sorted results',()=>{
    const {fixture,api}=setup();const router=TestBed.inject(Router);const navigate=vi.spyOn(router,'navigate').mockResolvedValue(true);
    fixture.componentInstance.update('  red   cotton ');fixture.componentInstance.submit();
    expect(api.record).toHaveBeenCalledWith('red cotton');
    expect(navigate).toHaveBeenCalledWith(['/products'],{queryParams:{search:'red cotton',sort:'relevance'}});
  });
});
