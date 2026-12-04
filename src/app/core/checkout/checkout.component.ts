import { ChangeDetectionStrategy, Component, effect, inject, signal, untracked } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { TemplatePage } from '../template-page';
import { CheckoutService } from '../../shared/services/checkout.service';
import { CustomerAuthService } from '../../shared/services/customer-auth.service';
import { CartService } from '../../shared/services/cart.service';
import { DeliveryAddressSelectionService } from '../../shared/services/delivery-address-selection.service';
import { CheckoutOrder, CheckoutQuote, CheckoutRequest, DeliveryAddress } from '../../shared/models/checkout';

@Component({
  selector: 'app-checkout', standalone: false, templateUrl: './checkout.component.html',
  styleUrl: './checkout.component.css', changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CheckoutComponent extends TemplatePage {
  protected override readonly pageTitle = 'Checkout';
  readonly auth = inject(CustomerAuthService);
  readonly cart = inject(CartService);
  private readonly api = inject(CheckoutService);
  private readonly deliverySelection = inject(DeliveryAddressSelectionService);
  readonly addresses = signal<DeliveryAddress[]>([]);
  readonly selectedAddress = signal<number | null>(null);
  readonly quote = signal<CheckoutQuote | null>(null);
  readonly order = signal<CheckoutOrder | null>(null);
  readonly addingAddress = signal(false);
  readonly loading = signal(false);
  readonly placing = signal(false);
  readonly sessionReady = signal(false);
  readonly error = signal('');
  readonly pending = signal<CheckoutRequest | null>(null);
  private sequence = 0;

  constructor() {
    super();
    void this.auth.restoreSession().finally(() => this.sessionReady.set(true));
    effect(() => {
      const customer = this.auth.customer();
      if (customer) untracked(() => { void this.load(customer.id); });
      else {
        ++this.sequence; this.addresses.set([]); this.quote.set(null); this.order.set(null);
        this.selectedAddress.set(null); this.pending.set(null); this.loading.set(false);
      }
    });
  }
  private key(id: number): string { return 'inkers.checkout.pending.' + id; }
  private store(id: number, request: CheckoutRequest | null): void {
    try { if (request) sessionStorage.setItem(this.key(id), JSON.stringify(request)); else sessionStorage.removeItem(this.key(id)); } catch { /* Retry remains safe within this page if storage is disabled. */ }
  }
  private read(id: number): CheckoutRequest | null {
    try { return JSON.parse(sessionStorage.getItem(this.key(id)) || 'null'); } catch { return null; }
  }
  async load(customerId = this.auth.customer()?.id): Promise<void> {
    if (!customerId || this.placing()) return;
    const sequence = ++this.sequence;
    this.loading.set(true); this.error.set(''); this.quote.set(null);
    try {
      const pending = this.pending() ?? this.read(customerId);
      this.pending.set(pending);
      if (pending) {
        try {
          const receipt = await this.api.find(pending.operationId);
          if (sequence !== this.sequence) return;
          this.complete(customerId, receipt); return;
        } catch (e) { if (!(e instanceof HttpErrorResponse && e.status === 404)) throw e; }
      }
      const addresses = await this.api.addresses();
      if (sequence !== this.sequence) return;
      this.addresses.set(addresses);
      this.selectedAddress.set(pending?.addressId ?? this.deliverySelection.resolve(customerId, addresses, this.api.defaultAddressId, this.selectedAddress()));
      this.addingAddress.set(addresses.length === 0 && !pending);
      const quote = await this.api.quote(this.selectedAddress());
      if (sequence !== this.sequence) return;
      this.quote.set(quote);
      if (pending) this.error.set('A previous order has not been confirmed. Retry it to check the result safely.');
    } catch (e) {
      if (sequence === this.sequence) { this.error.set(this.api.message(e)); this.expired(e); }
    } finally { if (sequence === this.sequence) this.loading.set(false); }
  }
  addressSaved(address: DeliveryAddress): void {
    this.addresses.update(rows => [address, ...rows]);
    this.selectDeliveryAddress(address.id);
  }
  /** Keeps a validated checkout selection for further cart navigation without changing the saved default. */
  selectDeliveryAddress(addressId: number): void {
    const customerId = this.auth.customer()?.id;
    if (!customerId || !this.addresses().some(row => row.id === addressId)) return;
    this.selectedAddress.set(addressId);
    this.deliverySelection.select(customerId, addressId);
    this.addingAddress.set(false);
    void this.load(customerId);
  }
  private expired(error: unknown): void {
    if (error instanceof HttpErrorResponse && error.status === 401) this.auth.customer.set(null);
  }
  private complete(customerId: number, receipt: CheckoutOrder): void {
    this.order.set(receipt); this.pending.set(null); this.store(customerId, null); this.error.set('');
    void this.cart.refresh(true);
  }
  async place(): Promise<void> {
    const customerId = this.auth.customer()?.id;
    if (!customerId || this.placing() || this.loading() || this.cart.loading()) return;
    let request = this.pending();
    if (!request) {
      const quote = this.quote(), addressId = this.selectedAddress();
      if (!quote?.items.length || !addressId || this.addingAddress()) { this.error.set('Select a delivery address and review your cart.'); return; }
      request = { operationId: crypto.randomUUID(), addressId, cartVersion: quote.cartVersion, quoteHash: quote.quoteHash };
      this.pending.set(request); this.store(customerId, request);
    }
    this.placing.set(true); this.error.set('');
    try {
      const receipt = await this.api.place(request);
      if (this.auth.customer()?.id === customerId) this.complete(customerId, receipt);
    } catch (e) {
      if (this.auth.customer()?.id !== customerId) return;
      this.error.set(this.api.message(e)); this.expired(e);
      // These responses reject before commit. Uncertain network/server failures retain the retry key.
      if (e instanceof HttpErrorResponse && (e.status === 400 || e.status === 409) && e.error?.rejected === true) {
        this.pending.set(null); this.store(customerId, null); this.quote.set(null);
      }
    } finally { this.placing.set(false); }
  }
}
