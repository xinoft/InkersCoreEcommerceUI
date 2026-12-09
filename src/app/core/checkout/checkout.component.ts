import { ChangeDetectionStrategy, Component, effect, inject, signal, untracked } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { TemplatePage } from '../template-page';
import { CheckoutService } from '../../shared/services/checkout.service';
import { CustomerAuthService } from '../../shared/services/customer-auth.service';
import { CartService } from '../../shared/services/cart.service';
import { DeliveryAddressSelectionService } from '../../shared/services/delivery-address-selection.service';
import { CheckoutOrder, CheckoutQuote, CheckoutRequest, DeliveryAddress } from '../../shared/models/checkout';
import { PaymentCheckout, PaymentStatus } from '../../shared/models/payment';
import { CheckoutPaymentState } from './checkout-payment-state.service';

@Component({
  selector: 'app-checkout', standalone: false, templateUrl: './checkout.component.html',
  styleUrl: './checkout.component.css', changeDetection: ChangeDetectionStrategy.OnPush, providers: [CheckoutPaymentState],
})
export class CheckoutComponent extends TemplatePage {
  protected override readonly pageTitle = 'Checkout';
  readonly auth = inject(CustomerAuthService);
  readonly cart = inject(CartService);
  readonly payment = inject(CheckoutPaymentState);
  readonly paymentStatus = PaymentStatus;
  private readonly api = inject(CheckoutService);
  private readonly router = inject(Router);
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
  private customerId?: number;

  constructor() {
    super();
    void this.auth.restoreSession().finally(() => this.sessionReady.set(true));
    effect(() => this.customerChanged(this.auth.customer()?.id));
    effect(() => this.leaveEmptyCheckout());
  }

  /** Leaves a newly emptied checkout after cart/session loading, while keeping payment recovery and receipts visible. */
  private leaveEmptyCheckout(): void {
    if (!this.sessionReady() || this.cart.loading() || this.cart.items().length) return;
    if (!this.hasCheckoutActivity()) untracked(() => { void this.router.navigateByUrl('/cart'); });
  }

  /** Avoids interrupting an order submission, payment reconciliation or completed receipt. */
  private hasCheckoutActivity(): boolean { return this.loading() || this.placing() || !!this.order() || !!this.payment.current(); }

  private customerChanged(id?: number): void {
    if (this.customerId !== id) this.changeOwner(id);
    if (id) untracked(() => { void this.load(id); });
  }

  private changeOwner(id?: number): void { this.customerId = id; this.resetSession(); }

  private resetSession(): void {
    ++this.sequence;
    this.clearReceipt();
    this.resetAddressSelection();
    this.payment.reset();
  }

  private clearReceipt(): void { this.order.set(null); this.quote.set(null); this.pending.set(null); }
  private resetAddressSelection(): void {
    this.addresses.set([]); this.selectedAddress.set(null); this.loading.set(false);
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
    this.beginLoad();
    await this.loadSession(customerId, sequence).catch(error => this.loadError(sequence, error)).finally(() => this.finishLoad(sequence));
  }

  private loadError(sequence: number, error: unknown): void { if (this.currentLoad(sequence)) this.reportError(error); }
  private finishLoad(sequence: number): void { if (this.currentLoad(sequence)) this.loading.set(false); }

  private beginLoad(): void { this.loading.set(true); this.error.set(''); this.quote.set(null); }
  private currentLoad(sequence: number): boolean { return sequence === this.sequence; }

  private async loadSession(customerId: number, sequence: number): Promise<void> {
    if (await this.recoverOnline(customerId, sequence)) return;
    if (await this.recoverCash(customerId, sequence)) return;
    await this.loadAddressAndQuote(customerId, sequence);
  }

  private async recoverOnline(customerId: number, sequence: number): Promise<boolean> {
    const online = await this.payment.initialize(customerId);
    if (!this.currentLoad(sequence)) return true;
    if (online) this.acceptPayment(customerId, online);
    return !!online;
  }

  private async recoverCash(customerId: number, sequence: number): Promise<boolean> {
    const pending = this.pending() ?? this.read(customerId);
    this.pending.set(pending);
    if (!pending) return false;
    return this.findReceipt(customerId, pending, sequence);
  }

  private async findReceipt(customerId: number, request: CheckoutRequest, sequence: number): Promise<boolean> {
    return this.api.find(request.operationId).then(receipt => this.recoveredReceipt(customerId, sequence, receipt)).catch(error => this.receiptError(error));
  }

  private recoveredReceipt(customerId: number, sequence: number, receipt: CheckoutOrder): boolean {
    if (this.currentLoad(sequence)) this.complete(customerId, receipt);
    return true;
  }

  private receiptError(error: unknown): boolean { if (this.notFound(error)) return false; throw error; }

  private notFound(error: unknown): boolean { return error instanceof HttpErrorResponse && error.status === 404; }

  private async loadAddressAndQuote(customerId: number, sequence: number): Promise<void> {
    const addresses = await this.api.addresses();
    if (!this.currentLoad(sequence)) return;
    this.acceptAddresses(customerId, addresses);
    await this.loadQuote(sequence);
  }

  private acceptAddresses(customerId: number, addresses: DeliveryAddress[]): void {
    const pending = this.pending();
    this.addresses.set(addresses);
    this.selectedAddress.set(pending?.addressId ?? this.deliverySelection.resolve(customerId, addresses, this.api.defaultAddressId, this.selectedAddress()));
    this.addingAddress.set(addresses.length === 0 && !pending);
  }

  private async loadQuote(sequence: number): Promise<void> {
    const quote = await this.api.quote(this.selectedAddress());
    if (!this.currentLoad(sequence)) return;
    this.quote.set(quote);
    if (this.pending()) this.error.set('A previous order has not been confirmed. Retry it to check the result safely.');
  }
  addressSaved(address: DeliveryAddress): void {
    this.addresses.update(rows => [address, ...rows]);
    this.selectDeliveryAddress(address.id);
  }
  /** Keeps a validated checkout selection for further cart navigation without changing the saved default. */
  selectDeliveryAddress(addressId: number): void {
    const customerId = this.auth.customer()?.id;
    if (!customerId || !this.addresses().some(row => row.id === addressId)) return;
    this.applyAddress(customerId, addressId);
  }

  private applyAddress(customerId: number, addressId: number): void {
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
    this.payment.clear(customerId);
    void this.cart.refresh(true);
  }
  async place(): Promise<void> {
    const customerId = this.auth.customer()?.id;
    if (!customerId || this.checkoutBusy()) return;
    if (this.onlineSelected()) await this.placeOnline(customerId);
    else await this.placeCash(customerId);
  }

  private checkoutBusy(): boolean { return this.placing() || this.loading() || this.cart.loading(); }
  private onlineSelected(): boolean { return !this.freeOrder() && (this.payment.selected() === 'razorpay' || !!this.payment.request()); }
  private cashAllowed(): boolean { return this.freeOrder() || !!this.payment.methods()?.cashOnDeliveryEnabled; }

  private async placeCash(customerId: number): Promise<void> {
    if (!this.cashAllowed()) { this.error.set('Cash on Delivery is not available. Select an enabled payment method.'); return; }
    const request = this.cashRequest(customerId);
    if (request) await this.submitCash(customerId, request);
  }

  private cashRequest(customerId: number): CheckoutRequest | null {
    const request = this.pending() ?? this.newRequest();
    if (request) this.savePending(customerId, request);
    else this.invalidCheckout();
    return request;
  }

  private savePending(customerId: number, request: CheckoutRequest): void { this.pending.set(request); this.store(customerId, request); }
  private invalidCheckout(): void { this.error.set('Select a delivery address and review your cart.'); }

  private async submitCash(customerId: number, request: CheckoutRequest): Promise<void> {
    await this.executePlacement(() => this.confirmCash(customerId, request), error => this.cashError(customerId, error));
  }

  private async confirmCash(customerId: number, request: CheckoutRequest): Promise<void> {
    const receipt = await this.api.place(request);
    if (this.ownsSession(customerId)) this.complete(customerId, receipt);
  }

  private async executePlacement(action: () => Promise<void>, failure: (error: unknown) => void): Promise<void> {
    this.startPlacing();
    await action().catch(failure).finally(() => this.placing.set(false));
  }

  private ownsSession(customerId: number): boolean { return this.auth.customer()?.id === customerId; }
  private startPlacing(): void { this.placing.set(true); this.error.set(''); }
  private reportError(error: unknown): void { this.error.set(this.api.message(error)); this.expired(error); }

  private cashError(customerId: number, error: unknown): void {
    if (!this.ownsSession(customerId)) return;
    this.reportError(error);
    if (this.rejected(error)) this.clearCashRequest(customerId);
  }

  private rejected(error: unknown): boolean { return error instanceof HttpErrorResponse && (error.status === 400 || error.status === 409) && error.error?.rejected === true; }
  private clearCashRequest(customerId: number): void { this.pending.set(null); this.store(customerId, null); this.quote.set(null); }

  /** Orders whose authoritative quote equals zero do not collect a payment. */
  freeOrder(): boolean { return !!this.quote()?.items.length && this.quote()?.totalAmount === 0; }

  /** Starts online payment only after the customer reviews a server-priced quote. */
  private async placeOnline(customerId: number): Promise<void> {
    const request = this.payment.request() ?? this.newRequest();
    if (!request) { this.invalidCheckout(); return; }
    if (this.paymentAllowed()) await this.paymentAction(customerId, () => this.startOnline(customerId, request));
  }

  private paymentAllowed(): boolean { return !!this.payment.methods()?.razorpayEnabled || !!this.payment.request(); }

  private newRequest(): CheckoutRequest | null {
    const quote = this.quote(), addressId = this.selectedAddress();
    return quote?.items.length && addressId && !this.addingAddress() ? { operationId: crypto.randomUUID(), addressId, cartVersion: quote.cartVersion, quoteHash: quote.quoteHash } : null;
  }

  private async startOnline(customerId: number, request: CheckoutRequest): Promise<PaymentCheckout> {
    const transaction = await this.payment.begin(customerId, request);
    return transaction.status === PaymentStatus.AwaitingPayment ? this.payment.pay() : transaction;
  }

  /** Reopens the same provider order rather than creating another transaction. */
  continuePayment(): void { this.withCustomer(() => this.payment.pay()); }
  /** Verifies a pending provider result with the server. */
  refreshPayment(): void { this.withCustomer(() => this.payment.refresh()); }
  /** Explicit cancellation is reconciled before inventory is released. */
  cancelPayment(): void { this.withCustomer(() => this.payment.cancel()); }

  private withCustomer(action: () => Promise<PaymentCheckout>): void {
    const customerId = this.auth.customer()?.id;
    if (customerId) void this.paymentAction(customerId, action);
  }

  private async paymentAction(customerId: number, action: () => Promise<PaymentCheckout>): Promise<void> {
    if (this.placing()) return;
    await this.executePlacement(() => this.confirmOnline(customerId, action), error => this.paymentError(customerId, error));
  }

  private async confirmOnline(customerId: number, action: () => Promise<PaymentCheckout>): Promise<void> { this.acceptPayment(customerId, await action()); }

  private acceptPayment(customerId: number, transaction: PaymentCheckout): void {
    if (this.auth.customer()?.id !== customerId) return;
    if (transaction.order && transaction.status === PaymentStatus.Paid) this.complete(customerId, transaction.order);
  }

  private paymentError(customerId: number, error: unknown): void {
    if (!this.ownsSession(customerId)) return;
    this.reportError(error);
    if (!this.payment.current() && this.rejected(error)) this.payment.clear(customerId);
  }

  /** Returns to ordinary checkout only after the previous payment is definitively closed. */
  restartCheckout(): void {
    const customerId = this.auth.customer()?.id;
    if (!customerId || !this.payment.closed()) return;
    this.payment.clear(customerId);
    void this.cart.refresh();
    void this.load(customerId);
  }
}
