import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { stockWarning } from '../models/stock-warning';
import { StockWarningComponent } from './stock-warning.component';

describe('Stock warning display', () => {
  beforeEach(() => TestBed.configureTestingModule({imports:[StockWarningComponent],providers:[provideHttpClient(),provideHttpClientTesting()]}));
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('shows only one to ten units with the correct severity and always shows zero stock', () => {
    expect(stockWarning(11,true)).toBeNull();
    expect(stockWarning(10,true)).toEqual({label:'10 stocks left',severity:'low'});
    expect(stockWarning(5,true)?.severity).toBe('low');
    expect(stockWarning(4,true)?.severity).toBe('critical');
    expect(stockWarning(1,true)).toEqual({label:'1 stock left',severity:'critical'});
    expect(stockWarning(0,true)?.label).toBe('Out of stock');
    expect(stockWarning(0,false)?.label).toBe('Out of stock');
    expect(stockWarning(4,false)).toBeNull();
  });

  it('loads configuration once and applies it across product cards', () => {
    const low = TestBed.createComponent(StockWarningComponent);
    low.componentRef.setInput('stockCount', 10);
    const critical = TestBed.createComponent(StockWarningComponent);
    critical.componentRef.setInput('stockCount', 2);
    low.detectChanges(); critical.detectChanges();
    expect(low.nativeElement.textContent).not.toContain('10');
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/stock-warning').flush({isEnabled:true});
    low.detectChanges(); critical.detectChanges();
    expect(low.nativeElement.querySelector('.low')?.textContent).toBe('10 stocks left');
    expect(critical.nativeElement.querySelector('.critical')?.textContent).toBe('2 stocks left');
  });

  it('hides numeric counts when disabled and retains out-of-stock messages', () => {
    const fixture = TestBed.createComponent(StockWarningComponent);
    fixture.componentRef.setInput('stockCount', 2);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/stock-warning').flush({isEnabled:false});
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.stock-warning-badge')).toBeNull();
    fixture.componentRef.setInput('stockCount', 0); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.unavailable')?.textContent).toBe('Out of stock');
  });
});
