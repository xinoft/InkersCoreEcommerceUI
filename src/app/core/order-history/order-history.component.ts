import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { CustomerAuthService } from '../../shared/services/customer-auth.service';
import { TemplatePage } from '../template-page';
interface OrderItem { imageUrl?: string | null; name: string; code: string; quantity: number; unitPrice: number; totalAmount: number; }
interface CustomerOrder { orderNumber: string; createdAt: string; status: number; statusName: string; totalAmount: number; quantity: number; items: OrderItem[]; }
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
  private version = 0;
  readonly statuses = ['Confirmed', 'Processing', 'In Transfer', 'Completed', 'Cancelled'];
  constructor() {
    super();
    effect(() => {
      const customer = this.auth.customer();
      untracked(() => {
        this.version++; this.orders.set([]); this.total.set(0); this.page.set(1); this.busy.set(false); this.error.set('');
        if (customer) void this.load();
      });
    });
    inject(DestroyRef).onDestroy(() => this.version++);
    void this.auth.restoreSession();
  }
  /** Hides media that is no longer available from storage. */
  imageFailed(event: Event): void { (event.target as HTMLImageElement).hidden = true; }
  /** Restarts pagination when the status selection changes. */
  filter(event: Event): void { this.status.set((event.target as HTMLSelectElement).value); this.page.set(1); void this.load(); }
  /** Moves between bounded server pages. */
  move(delta: number): void { this.page.update(value => value + delta); void this.load(); }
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
      this.orders.set(result.items); this.total.set(result.total);
    } catch {
      if (version === this.version) { this.orders.set([]); this.error.set('Unable to load your orders. Please sign in or try again.'); }
    } finally { if (version === this.version) this.busy.set(false); }
  }
}


