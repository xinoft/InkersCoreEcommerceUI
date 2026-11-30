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
  items:[{id:91,productId:8,name:'Historical product',code:'CODE',quantity:2,unitPrice:10,totalAmount:20,imageUrl:'https://example.test/product.jpg'}]};
const response = (items = [order], total = items.length) => ({items,total,page:1,pageSize:10});

describe('Customer order history screen', () => {
  it('shows the recorded cancellation refund beside the cancelled item without double-counting its value',async()=>{const fixture=await setup(),component=fixture.componentInstance,http=TestBed.inject(HttpTestingController);const pending=component.load();http.expectOne('/api/ecommerce/orders?page=1').flush({total:1,page:1,pageSize:10,items:[{...order,id:7,status:5,statusName:'Cancelled',totalAmount:25,financials:{originalAmount:25,cancelledAmount:25,refundedAmount:0,cancellationRefundedAmount:27.5,cancellationCompensationAmount:2.5,netAmount:-2.5},items:[{...order.items[0],id:11,status:5,statusName:'Cancelled',cancellationRefund:{amount:27.5,status:'Refund initiated',reverseCoupon:false,initiatedAt:'2026-11-23T08:00:00Z',initiatedByName:'Staff'}}]}]});await pending;fixture.detectChanges();expect(fixture.nativeElement.querySelector('.cancellation-refund-status').textContent).toContain('Refund initiated: ₹27.50');expect(fixture.nativeElement.querySelector('.order-financial-summary').textContent).toContain('Cancellation refunds');expect(component.orders()[0].financials?.netAmount).toBe(-2.5);});
  it('shows delivery rejection and its reason only beside the affected cancelled item',async()=>{const fixture=await setup(),component=fixture.componentInstance,http=TestBed.inject(HttpTestingController);const pending=component.load();http.expectOne('/api/ecommerce/orders?page=1').flush({total:1,page:1,pageSize:10,items:[{...order,id:7,status:6,statusName:'Partial',items:[{...order.items[0],id:11,status:5,statusName:'Cancelled'},{...order.items[0],id:12,status:4,statusName:'Completed'}],requests:[{id:9,orderItemId:11,kindName:'Customer refused delivery',status:'Customer refused delivery',reason:'Recipient refused parcel',createdAt:'2026-11-23T08:00:00Z'}]}]});await pending;fixture.detectChanges();expect(fixture.nativeElement.querySelectorAll('.delivery-rejection-status').length).toBe(1);expect(fixture.nativeElement.querySelector('.delivery-rejection-status').textContent).toContain('Customer refused delivery');expect(fixture.nativeElement.textContent).toContain('Recipient refused parcel');expect(component.orders()[0].items[1].deliveryRejectionStatus).toBeUndefined();});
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
  it('preserves original order total and renders cancellation, refund and net values separately',async()=>{
    const fixture=await setup(),component=fixture.componentInstance,http=TestBed.inject(HttpTestingController);const pending=component.load();http.expectOne('/api/ecommerce/orders?page=1').flush({total:1,page:1,pageSize:10,items:[{...order,totalAmount:100,financials:{originalAmount:100,cancelledAmount:30,refundedAmount:20,netAmount:50}}]});await pending;fixture.detectChanges();const summary=fixture.nativeElement.querySelector('.order-financial-summary');expect(summary.textContent).toContain('Original total');expect(summary.textContent).toContain('₹100.00');expect(summary.textContent).toContain('₹30.00');expect(summary.textContent).toContain('₹20.00');expect(summary.textContent).toContain('₹50.00');expect(component.orders()[0].totalAmount).toBe(100);
  });
  it('matches latest item and whole-order return requests when per-item status fields are absent',async()=>{
    const fixture=await setup(),component=fixture.componentInstance,http=TestBed.inject(HttpTestingController);
    const pending=component.load();http.expectOne('/api/ecommerce/orders?page=1').flush({total:1,page:1,pageSize:10,items:[{...order,id:7,items:[{...order.items[0],id:11},{...order.items[0],id:12}],requests:[{id:1,orderItemId:null,kindName:'Return',status:'Rejected',createdAt:'2026-11-22T10:00:00Z'},{id:2,orderItemId:12,kindName:'Return',status:'Pending',createdAt:'2026-11-22T10:00:00Z'}]}]});await pending;fixture.detectChanges();
    const items=component.orders()[0].items;expect(items[0].returnStatusName).toBe('Rejected');expect(items[1].returnStatusName).toBe('Pending review');expect(items[0].returnRequest?.id).toBe(1);expect(items[1].returnRequest?.id).toBe(2);expect(component.orders()[0].statusName).toBe('Confirmed');
  });
  it('submits an owned request with CSRF while leaving fulfillment unchanged',async()=>{
    const fixture=await setup(),component=fixture.componentInstance,http=TestBed.inject(HttpTestingController);
    Object.defineProperty(component.requestDialog!.nativeElement,'showModal',{value:vi.fn(),configurable:true});Object.defineProperty(component.requestDialog!.nativeElement,'close',{value:vi.fn(),configurable:true});
    component.openRequest(1,11,1,'Product');component.requestReason.set('Wrong size');const operation=component.requestTarget()!.operationId;
    const pending=component.submitRequest(new Event('submit'));http.expectOne('/api/ecommerce/order-requests/token').flush({csrfToken:'csrf'});await Promise.resolve();
    const request=http.expectOne('/api/ecommerce/orders/1/requests');expect(request.request.headers.get('X-Storefront-CSRF')).toBe('csrf');expect(request.request.body).toEqual({operationId:operation,kind:1,orderItemId:11,reason:'Wrong size'});request.flush({id:1,status:'Pending'});await Promise.resolve();http.expectOne('/api/ecommerce/orders?page=1').flush(response());await pending;
    expect(component.requestMessage()).toContain('item status has not changed');expect(component.orders()[0].status).toBe(1);
  });
  it('keeps the same operation and explanation after an uncertain failure',async()=>{
    const fixture=await setup(),component=fixture.componentInstance,http=TestBed.inject(HttpTestingController);Object.defineProperty(component.requestDialog!.nativeElement,'showModal',{value:vi.fn(),configurable:true});
    component.openRequest(1,null,2,'Order');component.requestReason.set('Return');const operation=component.requestTarget()!.operationId;
    for(let retry=0;retry<2;retry++){const pending=component.submitRequest(new Event('submit'));http.expectOne('/api/ecommerce/order-requests/token').flush({csrfToken:'csrf'});await Promise.resolve();const request=http.expectOne('/api/ecommerce/orders/1/requests');expect(request.request.body.operationId).toBe(operation);expect(request.request.body.reason).toBe('Return');request.flush({}, {status:503,statusText:'Unavailable'});await pending;component.requestReason.set('Changed');}
    expect(component.requestTarget()!.operationId).toBe(operation);
  });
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
    expect(details.querySelector('.order-product a')?.getAttribute('href')).toBe('/product-details?productId=8');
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

