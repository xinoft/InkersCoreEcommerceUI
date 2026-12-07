import { CommonModule } from '@angular/common';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, RouterModule } from '@angular/router';
import { CategoryNavigationComponent } from '../category-navigation/category-navigation.component';
import { CartService } from '../services/cart.service';
import { EcommerceCategoriesService } from '../services/ecommerce-categories.service';
import { ProductComparisonService } from '../services/product-comparison.service';
import { WishlistService } from '../services/wishlist.service';
import { HeaderNavigationComponent } from './header-navigation.component';
import { StorefrontSearchComponent } from '../storefront-search/storefront-search.component';
import { StorefrontSearchService } from '../services/storefront-search.service';
import { of } from 'rxjs';

describe('Storefront header', () => {
  const comparisonCount = signal(2);
  const cartCount = signal(3);
  const wishlistItems = signal([{}, {}]);

  beforeEach(() => {
    comparisonCount.set(2);
    cartCount.set(3);
    wishlistItems.set([{}, {}]);
    TestBed.configureTestingModule({
      declarations: [HeaderNavigationComponent, CategoryNavigationComponent],
      imports: [CommonModule, RouterModule, StorefrontSearchComponent],
      providers: [
        provideRouter([]),
        {provide:StorefrontSearchService,useValue:{context:()=>of({recent:[],popular:[],products:[],isTrending:false,isSignedIn:false})}},
        { provide: ProductComparisonService, useValue: { count: comparisonCount } },
        { provide: CartService, useValue: { count: cartCount } },
        { provide: WishlistService, useValue: { items: wishlistItems } },
        { provide: EcommerceCategoriesService, useValue: {
          load: vi.fn(),
          status: signal('ready'),
          categories: signal([{ id: 1, name: 'Sarees', children: [] }]),
        } },
      ],
    });
  });

  it('opens and closes the Angular-owned live search panel',()=>{
    const fixture=TestBed.createComponent(HeaderNavigationComponent);fixture.detectChanges();
    const trigger:HTMLButtonElement=fixture.nativeElement.querySelector('.search-trigger-active');
    trigger.click();fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-storefront-search')).not.toBeNull();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    fixture.componentInstance.closeSearch();fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-storefront-search')).toBeNull();
  });

  it('uses one template header with live counts and the existing action hooks across variants', () => {
    const fixture = TestBed.createComponent(HeaderNavigationComponent);
    fixture.componentRef.setInput('variant', 'cart');
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;

    expect(element.querySelectorAll('.rbt-header-9')).toHaveLength(1);
    expect(element.querySelector('app-category-navigation')).toBeNull();
    expect(element.querySelectorAll('.rbt-search-dropdown-activation')).toHaveLength(1);
    expect(element.querySelector('.hamberger-button')).not.toBeNull();
    expect(element.querySelector('.search-trigger-active')).not.toBeNull();
    expect(element.querySelector('[data-bs-target="#signinModal"]')).not.toBeNull();
    expect(element.querySelector('.rbt-cart-sidenav-activation')).not.toBeNull();
    expect(element.querySelector('a[href="/compare"] .access-box-count')?.textContent).toBe('2');
    expect(element.querySelector('a[href="/wishlist"] .access-box-count')?.textContent).toBe('2');
    cartCount.set(4);
    fixture.detectChanges();
    expect(element.querySelector('.rbt-mini-cart .access-box-count')?.textContent).toBe('4');
  });

  it('opens the real category menu and closes it with Escape or an outside click', () => {
    const fixture = TestBed.createComponent(HeaderNavigationComponent);
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    const trigger = element.querySelector<HTMLButtonElement>('.storefront-category-trigger')!;
    trigger.click();
    fixture.detectChanges();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(element.querySelector('#header-categories a[href="/products?categoryId=1"]')?.textContent).toBe('Sarees');
    expect(element.querySelector('#header-categories .mainmenu > li:last-child a')?.getAttribute('href')).toBe('/products');

    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(element.querySelector('#header-categories')).toBeNull();

    trigger.click();
    fixture.detectChanges();
    document.body.click();
    fixture.detectChanges();
    expect(element.querySelector('#header-categories')).toBeNull();
  });

  it('closes the category dropdown when a category is selected', () => {
    const fixture = TestBed.createComponent(HeaderNavigationComponent);
    fixture.detectChanges();
    fixture.componentInstance.toggleCategories();
    fixture.detectChanges();
    const panel = fixture.debugElement.queryAll(By.directive(CategoryNavigationComponent))
      .filter(node => node.componentInstance.mobile());
    expect(panel).toHaveLength(1);
    panel[0].componentInstance.select();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#header-categories')).toBeNull();
  });

  it('keeps the category panel open when a focused status control is replaced', () => {
    const fixture = TestBed.createComponent(HeaderNavigationComponent);
    fixture.detectChanges();
    fixture.componentInstance.toggleCategories();
    fixture.detectChanges();
    const menu = fixture.nativeElement.querySelector('.storefront-category-menu');
    menu.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#header-categories')).not.toBeNull();
  });
});
