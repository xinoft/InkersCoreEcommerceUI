import { NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { RouterModule, provideRouter } from '@angular/router';
import { OrderHistoryComponent } from './order-history.component';
import { CustomerAuthService } from '../../shared/services/customer-auth.service';
import { TemplateRuntimeService } from '../../shared/services/template-runtime.service';
const order = {orderNumber:'ORD-000001',createdAt:'2026-01-01T00:00:00Z',status:1,statusName:'Confirmed',totalAmount:20,quantity:2,
  items:[{name:'Historical product',code:'CODE',quantity:2,unitPrice:10,totalAmount:20,imageUrl:'https://example.test/product.jpg'}]};
const response = (items = [order], total = items.length) => ({items,total,page:1,pageSize:10});

describe('Customer order history screen', () => {
  const customer = signal<object | null>(null);
  beforeEach(() => {
    customer.set(null);
    TestBed.configureTestingModule({declarations:[OrderHistoryComponent],imports:[CommonModule,RouterModule],schemas:[NO_ERRORS_SCHEMA],providers:[
      provideRouter([]),provideHttpClient(),provideHttpClientTesting(),
      {provide:CustomerAuthService,useValue:{customer,restoreSession:async()=>{}}},
      {provide:TemplateRuntimeService,useValue:{load:async()=>{},mount:()=>{},unmount:()=>{}}}
    ]});
  });
  afterEach(() => TestBed.inject(HttpTestingController).verify());
  async function setup(login = true, total = 1) {
    if (login) customer.set({id:1});
    const fixture = TestBed.createComponent(OrderHistoryComponent); fixture.detectChanges();
    if (login) { TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/orders?page=1').flush(response([order],total)); await fixture.whenStable(); fixture.detectChanges(); }
    return fixture;
  }
  it('requires login and sends no history request for a guest', async () => {
    const fixture = await setup(false);
    expect(fixture.nativeElement.textContent).toContain('Sign in to view your orders');
    TestBed.inject(HttpTestingController).expectNone(request => request.url === '/api/ecommerce/orders');
  });
  it('renders historical totals, status and image only inside expanded content', async () => {
    const fixture = await setup(); const element: HTMLElement = fixture.nativeElement;
    expect(element.textContent).toContain('ORD-000001'); expect(element.textContent).toContain('Historical product');
    expect(element.textContent).toContain('Confirmed'); expect(element.textContent).toContain('₹20.00');
    expect(element.querySelector('summary img')).toBeNull();
    const details = element.querySelector('details')!; expect(details.open).toBe(false); details.open = true;
    expect(details.querySelector('td img')?.getAttribute('src')).toBe(order.items[0].imageUrl);
  });
  it('resets to the first page and sends the selected status to the server', async () => {
    const fixture = await setup(true,21); const component = fixture.componentInstance;
    component.page.set(3); component.filter({target:{value:'4'}} as unknown as Event);
    const request = TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/orders?page=1&status=4');
    expect(component.page()).toBe(1); request.flush(response([])); await fixture.whenStable(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No orders found.');
  });
  it('requests the next page and disables next at the last page', async () => {
    const fixture = await setup(true,11); fixture.componentInstance.move(1);
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/orders?page=2').flush(response([order],11));
    await fixture.whenStable(); fixture.detectChanges();
    const next = Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>).find(button => button.textContent?.trim() === 'Next');
    expect(next?.disabled).toBe(true);
  });
  it('shows retry feedback after failure and loads successfully on retry', async () => {
    const fixture = await setup(); const pending = fixture.componentInstance.load();
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/orders?page=1').flush({}, {status:503,statusText:'Unavailable'});
    await pending; expect(fixture.componentInstance.error()).toContain('Unable to load'); expect(fixture.componentInstance.busy()).toBe(false);
    const retry = fixture.componentInstance.load(); TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/orders?page=1').flush(response());
    await retry; expect(fixture.componentInstance.error()).toBe(''); expect(fixture.componentInstance.orders()).toHaveLength(1);
  });
  it('ignores older filter responses that finish after a newer request', async () => {
    const fixture = await setup(); const component = fixture.componentInstance;
    const old = component.load(); const stale = TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/orders?page=1');
    component.filter({target:{value:'5'}} as unknown as Event);
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/orders?page=1&status=5').flush(response([])); await Promise.resolve();
    stale.flush(response()); await old; expect(component.orders()).toEqual([]);
  });
  it('clears private orders and ignores pending responses after logout', async () => {
    const fixture = await setup(); const pending = fixture.componentInstance.load();
    const request = TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/orders?page=1');
    customer.set(null); TestBed.tick(); request.flush(response()); await pending;
    expect(fixture.componentInstance.orders()).toEqual([]); expect(fixture.componentInstance.total()).toBe(0);
  });
  it('reloads the new account and does not retain the previous account page', async () => {
    const fixture = await setup(); fixture.componentInstance.page.set(2);
    customer.set({id:2}); TestBed.tick(); expect(fixture.componentInstance.orders()).toEqual([]);
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/orders?page=1').flush(response([])); await fixture.whenStable();
    expect(fixture.componentInstance.page()).toBe(1); expect(fixture.componentInstance.orders()).toEqual([]);
  });
  it('keeps item details when no product image is available', async () => {
    const fixture = await setup(); const pending = fixture.componentInstance.load();
    TestBed.inject(HttpTestingController).expectOne('/api/ecommerce/orders?page=1').flush(response([{...order,items:[{...order.items[0],imageUrl:''}]}]));
    await pending; fixture.detectChanges(); expect(fixture.nativeElement.querySelector('td img')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Historical product');
  });
});

