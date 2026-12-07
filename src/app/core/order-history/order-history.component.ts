import {OrderFinancialTotals} from '../../shared/models/checkout';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, ViewChild, effect, inject, signal, untracked } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { CustomerAuthService } from '../../shared/services/customer-auth.service';
import { TemplatePage } from '../template-page';
interface CustomerOrderRequest {reason?:string;id:number;orderItemId:number|null;kindName:string;status:string;createdAt:string;refundAmount?:number|null;returnHistory?:{id:number;statusName:string;changedAt:string;refundAmount:number|null}[];}
interface OrderItem { productId?:number; cancellationRefund?:{amount:number;status:string;reverseCoupon:boolean;initiatedAt:string;initiatedByName:string}|null; deliveryRejectionStatus?:string|null; requestHistory?:CustomerOrderRequest[]; returnRequest?:CustomerOrderRequest; cancellationRequestStatus?:string|null; returnStatusName?:string|null; id?:number; status?:number; statusName?:string; canCancel?:boolean; canReturn?:boolean; imageUrl?: string | null; name: string; code: string; quantity: number; unitPrice: number; totalAmount: number; }
interface CustomerOrder { paymentMethod?:string|null; paymentMode?:number|null; financials?:OrderFinancialTotals; deliveryCharge?:number; id?:number; canCancel?:boolean; canReturn?:boolean; requests?:CustomerOrderRequest[]; orderNumber: string; createdAt: string; orderDate?: string; status: number; statusName: string; totalAmount: number; quantity: number; items: OrderItem[]; }
interface OrderPage { total: number; page: number; pageSize: number; items: CustomerOrder[]; }
/** Loads private order snapshots and discards responses when the account or filter changes. */
@Component({ selector: 'app-order-history', standalone: false, templateUrl: './order-history.component.html', styleUrl: './order-history.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush })
export class OrderHistoryComponent extends TemplatePage {
  readonly auth = inject(CustomerAuthService);
  private readonly http = inject(HttpClient);
  protected override readonly pageTitle = 'Order history';
  readonly orders = signal<CustomerOrder[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly status = signal('');
  readonly busy = signal(false);
  readonly error = signal('');
  @ViewChild('requestDialog') requestDialog?:ElementRef<HTMLDialogElement>;
  readonly requestTarget=signal<{orderId:number;itemId:number|null;kind:number;label:string;operationId:string;submittedReason?:string}|null>(null);
  readonly requestReason=signal('');readonly requestBusy=signal(false);readonly requestError=signal('');readonly requestMessage=signal('');
  private version = 0;
  readonly statuses = ['Confirmed', 'Processing', 'In Transfer', 'Completed', 'Cancelled', 'Partial', 'Closed'];
  constructor() {
    super();
    effect(() => {
      const customer = this.auth.customer();
      untracked(() => {
        if(this.requestDialog?.nativeElement.open)this.requestDialog.nativeElement.close();this.requestTarget.set(null);this.requestMessage.set('');
        this.version++; this.orders.set([]); this.total.set(0); this.page.set(1); this.busy.set(false); this.error.set('');
        if (customer) void this.load();
      });
    });
    inject(DestroyRef).onDestroy(() => this.version++);
    void this.auth.restoreSession();
  }
  /** Opens a request confirmation without changing fulfillment. */
  openRequest(orderId:number|undefined,itemId:number|null,kind:number,label:string):void{
    if(!orderId || this.requestBusy())return;
    this.requestTarget.set({orderId,itemId,kind,label,operationId:crypto.randomUUID()});this.requestReason.set('');this.requestError.set('');this.requestDialog?.nativeElement.showModal();
  }
  /** Retains the request operation while a submission is in progress. */
  closeRequest(event?:Event):void{if(this.requestBusy()){event?.preventDefault();return;}this.requestDialog?.nativeElement.close();this.requestTarget.set(null);}
  /** Submits under current authentication and CSRF, ignoring obsolete account responses. */
  async submitRequest(event:Event):Promise<void>{
    event.preventDefault();const target=this.requestTarget(),owner=this.auth.customer()?.id;if(!target || !owner || this.requestBusy())return;
    target.submittedReason ??=this.requestReason().trim();
    this.requestBusy.set(true);this.requestError.set('');
    try{const challenge=await firstValueFrom(this.http.get<{csrfToken:string}>('/api/ecommerce/order-requests/token').pipe(timeout(15000)));
      if(this.auth.customer()?.id!==owner || this.requestTarget()!==target)return;
      await firstValueFrom(this.http.post('/api/ecommerce/orders/'+target.orderId+'/requests',{operationId:target.operationId,kind:target.kind,orderItemId:target.itemId,reason:target.submittedReason},{headers:{'X-Storefront-CSRF':challenge.csrfToken}}).pipe(timeout(15000)));
      if(this.auth.customer()?.id!==owner || this.requestTarget()!==target)return;
      this.requestDialog?.nativeElement.close();this.requestTarget.set(null);this.requestMessage.set('Your request was submitted for administrator review. The item status has not changed.'+(target.kind===1?' The item will be cancelled after admin approval.':''));await this.load();
    }catch(error:any){if(this.auth.customer()?.id===owner && this.requestTarget()===target)this.requestError.set(error?.error?.message || 'Unable to confirm the request. Retry to check it safely.');}
    finally{this.requestBusy.set(false);}
  }
  /** Hides media that is no longer available from storage. */
  imageFailed(event: Event): void { (event.target as HTMLImageElement).hidden = true; }
  /** Restarts pagination when the status selection changes. */
  filter(event: Event): void { this.status.set((event.target as HTMLSelectElement).value); this.page.set(1); void this.load(); }
  /** Moves between bounded server pages. */
  move(delta: number): void { this.page.update(value => value + delta); void this.load(); }
  /** Attaches matching request details so older API responses also display review status beside each item. */
  private withRequestDetails(order:CustomerOrder):CustomerOrder {
    return {...order,items:order.items.map(item=>this.itemRequests(order,item))};
  }
  /** Keeps item and whole-order submissions scoped to their actual purchased allocations. */
  private itemRequests(order:CustomerOrder,item:OrderItem):OrderItem {
    const cancellation=this.latestRequest(order,item,'Cancellation'),returned=this.latestRequest(order,item,'Return');
    const delivery=this.requestsForItem(order,item).find(request=>['Failed delivery','Customer refused delivery'].includes(request.kindName));
    return {...item,deliveryRejectionStatus:delivery?.kindName ?? item.deliveryRejectionStatus,cancellationRequestStatus:this.reviewLabel(cancellation) ?? item.cancellationRequestStatus,returnStatusName:this.reviewLabel(returned) ?? item.returnStatusName,returnRequest:returned,requestHistory:this.requestsForItem(order,item)};
  }
  /** Selects the newest request of the requested kind for this purchased item. */
  private latestRequest(order:CustomerOrder,item:OrderItem,kind:string):CustomerOrderRequest|undefined {
    return this.requestsForItem(order,item).find(request=>request.kindName===kind);
  }
  /** Preserves all matching submissions in one item-level history, including whole-order requests. */
  private requestsForItem(order:CustomerOrder,item:OrderItem):CustomerOrderRequest[] {
    return (order.requests || []).filter(request=>request.orderItemId==null || request.orderItemId===item.id)
      .sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt) || b.id-a.id);
  }
  /** Uses a clear review label while preserving approved pickup and refund stages. */
  private reviewLabel(request:CustomerOrderRequest|undefined):string|undefined {
    return request?.status==='Pending'?'Pending review':request?.status;
  }
  /** Reads only the signed-in account and ignores late responses after navigation or logout. */
  async load(): Promise<void> {
    if (!this.auth.customer()) return;
    const version = ++this.version;
    this.busy.set(true); this.error.set('');
    try {
      const params: Record<string, string> = { page: String(this.page()) };
      if (this.status()) params['status'] = this.status();
      const result = await firstValueFrom(this.http.get<OrderPage>('/api/ecommerce/orders', { params }).pipe(timeout(15000)));
      if (version !== this.version) return;
      this.orders.set(result.items.map(order=>this.withRequestDetails(order))); this.total.set(result.total);
    } catch {
      if (version === this.version) { this.orders.set([]); this.error.set('Unable to load your orders. Please sign in or try again.'); }
    } finally { if (version === this.version) this.busy.set(false); }
  }
}


