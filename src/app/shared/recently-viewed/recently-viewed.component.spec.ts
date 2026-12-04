import { CommonModule } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, RouterModule } from '@angular/router';
import { ComparisonImageComponent } from '../product-comparison/comparison-image.component';
import { ProductPriceComponent } from '../product-price/product-price.component';
import { RecentlyViewedComponent } from './recently-viewed.component';
import { StockWarningComponent } from '../stock-warning/stock-warning.component';
import { StockWarningService } from '../services/stock-warning.service';
import { signal } from '@angular/core';

describe('Recently viewed products', () => {
  const key = 'inkers.recently-viewed.v1';

  beforeEach(() => {
    localStorage.removeItem(key);
    TestBed.configureTestingModule({
      declarations: [RecentlyViewedComponent, ProductPriceComponent],
      imports: [CommonModule, RouterModule, ComparisonImageComponent, StockWarningComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: StockWarningService, useValue: { enabled: signal(false) } }],
    });
  });
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    localStorage.removeItem(key);
  });

  it('shows the latest other products with live images, prices and links', async () => {
    localStorage.setItem(key, '[3,2,1]');
    const fixture = TestBed.createComponent(RecentlyViewedComponent);
    fixture.componentRef.setInput('excludeProductId', 3);
    fixture.detectChanges();
    TestBed.tick();
    const http = TestBed.inject(HttpTestingController);
    http.expectNone('/api/ecommerce/products/3');
    http.expectOne('/api/ecommerce/products/1').flush({ id: 1, name: 'First saree', currentPrice: 500, files: [] });
    http.expectOne('/api/ecommerce/products/2').flush({ id: 2, name: 'Latest saree', price: 1000, currentPrice: 900,
      files: [{ id: 1, contentType: 'image/jpeg', isDefault: true, url: '/saree.jpg' }] });
    await fixture.whenStable();
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    const links = [...element.querySelectorAll('.rbt-card-title a')];
    expect(links.map(link => link.textContent)).toEqual(['Latest saree', 'First saree']);
    expect(links[0].getAttribute('href')).toContain('productId=2');
    expect(element.querySelector('img')?.getAttribute('src')).toBe('/saree.jpg');
    expect(element.textContent).toContain('₹900.00');
    expect(element.textContent).not.toContain('GoPro');
  });

  it('shows an honest empty state without sample products', async () => {
    const fixture = TestBed.createComponent(RecentlyViewedComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('No recently viewed products yet.');
    expect(fixture.nativeElement.querySelector('.rbt-product-card')).toBeNull();
  });
});
