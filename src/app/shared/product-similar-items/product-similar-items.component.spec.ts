import { CommonModule } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, RouterModule } from '@angular/router';
import { ProductQuickViewService } from '../services/product-quick-view.service';
import { ProductSimilarItemsComponent } from './product-similar-items.component';

describe('Similar product snapshot', () => {
  beforeEach(() => TestBed.configureTestingModule({
    declarations: [ProductSimilarItemsComponent], imports: [CommonModule, RouterModule], schemas: [NO_ERRORS_SCHEMA],
    providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
      { provide: ProductQuickViewService, useValue: { open: () => {} } }],
  }));
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  function product(id: number, viewerCount: number) {
    return { product: { id, name: `Saree ${id}`, files: [], categories: [], currentPrice: 900, stockCount: 1 }, viewerCount };
  }

  it('renders the sampled products in order and badges only positive viewer counts', async () => {
    const fixture = TestBed.createComponent(ProductSimilarItemsComponent);
    fixture.componentRef.setInput('productId', 1);
    fixture.detectChanges(); TestBed.tick();
    const http = TestBed.inject(HttpTestingController);
    const request = http.expectOne('/api/ecommerce/products/1/similar');
    expect(request.request.method).toBe('GET');
    request.flush({ viewerWindowMinutes: 5, items: [product(5, 3), product(4, 0), product(3, 1), product(2, 0)] });
    await fixture.whenStable(); fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    expect([...element.querySelectorAll('.similar-product-card')].map(card => card.getAttribute('data-product-id'))).toEqual(['5','4','3','2']);
    const badges = [...element.querySelectorAll('.similar-viewer-badge')];
    expect(badges.map(badge => badge.textContent?.trim())).toEqual(['3','1']);
    expect(badges[0].getAttribute('title')).toBe('3 people viewed this item in the last 5 minutes');
    expect(badges[1].getAttribute('title')).toBe('1 person viewed this item in the last 5 minutes');
    expect(element.textContent).not.toContain('Unimart');
    fixture.detectChanges(); TestBed.tick();
    http.expectNone('/api/ecommerce/products/1/similar');
  });

  it('cancels stale samples when a new product opens and hides an empty result', async () => {
    const fixture = TestBed.createComponent(ProductSimilarItemsComponent);
    fixture.componentRef.setInput('productId', 1);
    fixture.detectChanges(); TestBed.tick();
    const http = TestBed.inject(HttpTestingController);
    const previous = http.expectOne('/api/ecommerce/products/1/similar');
    fixture.componentRef.setInput('productId', 6);
    fixture.detectChanges(); TestBed.tick();
    expect(previous.cancelled).toBe(true);
    http.expectOne('/api/ecommerce/products/6/similar').flush({ viewerWindowMinutes: 5, items: [] });
    await fixture.whenStable(); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('section')).toBeNull();
  });

  it('requests eight cart recommendations for the complete set of cart products', async () => {
    const fixture = TestBed.createComponent(ProductSimilarItemsComponent);
    fixture.componentRef.setInput('kind', 'cart');
    fixture.componentRef.setInput('cartProductIds', [1, 2]);
    fixture.detectChanges(); TestBed.tick();
    const http = TestBed.inject(HttpTestingController);
    const request = http.expectOne('/api/ecommerce/products/cart-recommendations?productIds=1&productIds=2');
    request.flush({ viewerWindowMinutes: 5, items: Array.from({ length: 8 }, (_, index) => product(index + 3, 0)) });
    await fixture.whenStable(); fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    const track = element.querySelector<HTMLElement>('.fbt-carousel-track')!;
    expect(track.querySelectorAll('.fbt-carousel-card .similar-product-card')).toHaveLength(8);
    expect(element.querySelectorAll('.fbt-heading-row .fbt-carousel-arrow')).toHaveLength(2);
    expect(element.querySelector('section')?.getAttribute('aria-label')).toBe('Similar items');
    expect(element.querySelector('.rbt-carousel-view-all')?.textContent).toContain('View All Products');
    Object.defineProperties(track, { clientWidth: { value: 400 }, scrollWidth: { value: 816 }, scrollLeft: { value: 0, writable: true } });
    fixture.componentInstance.updateNavigation(track); fixture.detectChanges();
    expect(fixture.componentInstance.canNext()).toBe(true);
    expect(fixture.componentInstance.canPrevious()).toBe(false);
    track.scrollLeft = 416;
    fixture.componentInstance.updateNavigation(track); fixture.detectChanges();
    expect(fixture.componentInstance.canNext()).toBe(false);
    expect(fixture.componentInstance.canPrevious()).toBe(true);
    fixture.componentRef.setInput('cartProductIds', [1, 2]);
    fixture.detectChanges(); TestBed.tick();
    http.expectNone(request.request.urlWithParams);
    fixture.componentRef.setInput('cartProductIds', []);
    fixture.detectChanges(); TestBed.tick();
    expect(fixture.nativeElement.querySelector('section')).toBeNull();
  });

  it('loads twelve co-purchases and keeps responsive carousel navigation outside the cards', async () => {
    const fixture = TestBed.createComponent(ProductSimilarItemsComponent);
    fixture.componentRef.setInput('productId', 1);
    fixture.componentRef.setInput('kind', 'frequently-bought');
    fixture.detectChanges(); TestBed.tick();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/ecommerce/products/1/frequently-bought-together').flush(
      Array.from({ length: 12 }, (_, index) => product(index + 2, 0).product));
    await fixture.whenStable(); fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    const track = element.querySelector<HTMLElement>('.fbt-carousel-track')!;
    expect(track.querySelectorAll('.fbt-carousel-card')).toHaveLength(12);
    expect(track.querySelector('.fbt-carousel-arrow')).toBeNull();
    expect(element.querySelectorAll('.fbt-heading-row .fbt-carousel-arrow')).toHaveLength(2);
    expect(element.querySelector('.similar-viewer-badge')).toBeNull();
    expect(element.textContent).toContain('Frequently Bought Together');
    Object.defineProperties(track, { clientWidth: { value: 400 }, scrollWidth: { value: 1200 }, scrollLeft: { value: 0, writable: true } });
    fixture.componentInstance.updateNavigation(track); fixture.detectChanges();
    expect(fixture.componentInstance.canPrevious()).toBe(false);
    expect(fixture.componentInstance.canNext()).toBe(true);
    track.scrollLeft = 800;
    fixture.componentInstance.updateNavigation(track); fixture.detectChanges();
    expect(fixture.componentInstance.canPrevious()).toBe(true);
    expect(fixture.componentInstance.canNext()).toBe(false);
  });
});
