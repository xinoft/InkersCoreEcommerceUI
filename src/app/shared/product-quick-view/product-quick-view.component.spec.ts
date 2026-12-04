import { CommonModule } from '@angular/common';
import { NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, RouterModule } from '@angular/router';
import { ProductQuickViewService } from '../services/product-quick-view.service';
import { ProductActivity } from '../services/product-activity.service';
import { StorefrontProduct } from '../models/storefront-product';
import { ProductQuickViewComponent } from './product-quick-view.component';

describe('Compact live quick view', () => {
  const item = {id:1,name:'Actual saree',code:'HUG01',files:[],categories:[],stockCount:1,price:1299,currentPrice:1299,colour:'#F4C51A'} as unknown as StorefrontProduct;
  const activity: ProductActivity = {soldQuantity:0,viewerCount:7,showSales:false,showViewers:true,salesWindowHours:10,viewerWindowMinutes:5};

  function setup(stats: ProductActivity | null) {
    TestBed.configureTestingModule({declarations:[ProductQuickViewComponent],imports:[CommonModule,RouterModule],schemas:[NO_ERRORS_SCHEMA],providers:[provideRouter([]),{
      provide:ProductQuickViewService,useValue:{selected:signal(item),state:signal({product:item,loading:false,error:'',activity:stats})},
    }]});
    const fixture = TestBed.createComponent(ProductQuickViewComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows actual viewer counts, hides dummy text and groups the purchase controls', () => {
    const element = setup(activity);
    expect(element.querySelector('.quick-viewers')?.textContent?.trim()).toContain('7 people viewed this in the last 5 minutes');
    expect(element.querySelector('.quick-purchase app-add-to-cart.quick-view-action')).not.toBeNull();
    expect(element.querySelector('.quick-option strong')?.textContent?.trim()).toBe('Colour:');
    expect(element.querySelector('.quick-description')).toBeNull();
    expect(element.querySelector('.quick-no-image')).not.toBeNull();
    for (const sample of ['Brand:', 'All Europe', 'Verified', 'Classic', 'Everyday', '20 people are viewing this']) expect(element.textContent).not.toContain(sample);
  });

  it('does not show an unqualified or zero viewer count', () => {
    const element = setup({...activity,viewerCount:2,showViewers:false});
    expect(element.querySelector('.quick-viewers')).toBeNull();
  });
});
