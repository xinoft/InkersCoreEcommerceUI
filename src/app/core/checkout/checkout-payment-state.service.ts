import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { CheckoutRequest } from '../../shared/models/checkout';
import { CheckoutPaymentMethod, PaymentCheckout, PaymentMethods, PaymentStatus } from '../../shared/models/payment';
import { CheckoutPaymentApi } from '../../shared/services/checkout-payment-api.service';
import { RazorpayCheckoutService } from '../../shared/services/razorpay-checkout.service';

/** Owns reload-safe payment state independently of ordinary Cash on Delivery checkout. */
@Injectable()
export class CheckoutPaymentState {
  private readonly api = inject(CheckoutPaymentApi);
  private readonly razorpay = inject(RazorpayCheckoutService);
  readonly methods = signal<PaymentMethods | null>(null);
  readonly selected = signal<CheckoutPaymentMethod>('cod');
  readonly current = signal<PaymentCheckout | null>(null);
  readonly request = signal<CheckoutRequest | null>(null);
  readonly busy = signal(false);
  readonly canContinue = computed(() => this.current()?.status === PaymentStatus.AwaitingPayment && !!this.current()?.razorpayOrderId);
  readonly canCancel = computed(() => [PaymentStatus.Creating, PaymentStatus.AwaitingPayment].includes(this.current()?.status as PaymentStatus));
  readonly closed = computed(() => [PaymentStatus.Cancelled, PaymentStatus.Expired].includes(this.current()?.status as PaymentStatus));
  private generation = 0;

  /** Loads available methods and recovers transactions independently of the current cart. */
  async initialize(customerId: number): Promise<PaymentCheckout | null> {
    const generation = ++this.generation;
    this.current.set(null);
    const methods = await this.api.methods();
    this.checkGeneration(generation);
    this.acceptMethods(methods);
    return this.recover(customerId, generation);
  }

  private acceptMethods(methods: PaymentMethods): void { this.methods.set(methods); this.selectAvailable(methods); }

  private selectAvailable(methods: PaymentMethods): void {
    if (!methods.cashOnDeliveryEnabled) this.selected.set('razorpay');
    else if (!methods.razorpayEnabled) this.selected.set('cod');
  }

  private async recover(customerId: number, generation: number): Promise<PaymentCheckout | null> {
    const active = await this.api.active();
    this.checkGeneration(generation);
    return this.resolveRecovery(customerId, generation, active);
  }

  private resolveRecovery(customerId: number, generation: number, active: PaymentCheckout | null): Promise<PaymentCheckout | null> {
    const id = this.restoreRequest(customerId);
    if (active) return Promise.resolve(this.rememberActive(customerId, active, generation));
    return id ? this.recoverSaved(id, generation) : Promise.resolve(null);
  }

  private restoreRequest(customerId: number): string | null {
    const saved = this.readRequest(customerId);
    this.request.set(saved);
    return saved?.operationId ?? this.readId(customerId);
  }

  private rememberActive(customerId: number, active: PaymentCheckout, generation: number): PaymentCheckout {
    this.storeId(customerId, active.transactionId);
    return this.update(active, generation);
  }

  private async recoverSaved(id: string, generation: number): Promise<PaymentCheckout | null> {
    try { return this.update(await this.api.read(id), generation); }
    catch (error) { if (this.notFound(error)) return null; throw error; }
  }

  private notFound(error: unknown): boolean { return error instanceof HttpErrorResponse && error.status === 404; }

  /** Writes the original submission before the request so a dropped response can be safely recovered. */
  async begin(customerId: number, request: CheckoutRequest): Promise<PaymentCheckout> {
    const generation = this.generation;
    const original = this.request() ?? request;
    this.rememberRequest(customerId, original);
    return this.update(await this.api.begin(original), generation);
  }

  private rememberRequest(customerId: number, request: CheckoutRequest): void {
    this.request.set(request); this.persist(customerId, request); this.storeId(customerId, request.operationId);
  }

  /** Reuses the same provider order and asks the server to verify every successful callback. */
  async pay(): Promise<PaymentCheckout> {
    const generation = this.generation;
    const fresh = await this.refresh();
    return this.payable(fresh) ? this.openPayment(fresh, generation) : fresh;
  }

  private payable(row: PaymentCheckout): boolean { return row.status === PaymentStatus.AwaitingPayment && !!row.razorpayOrderId; }

  private async openPayment(row: PaymentCheckout, generation: number): Promise<PaymentCheckout> {
    const callback = await this.razorpay.open(row);
    this.checkGeneration(generation);
    return this.update(await this.verifyOrRefresh(row, callback), generation);
  }

  private verifyOrRefresh(row: PaymentCheckout, callback: import('../../shared/models/payment').RazorpayCallback | null): Promise<PaymentCheckout> {
    return callback ? this.api.verify(row.transactionId, callback) : this.api.refresh(row.transactionId);
  }

  async refresh(): Promise<PaymentCheckout> { const generation = this.generation; return this.update(await this.api.refresh(this.required().transactionId), generation); }
  async cancel(): Promise<PaymentCheckout> { const generation = this.generation; return this.update(await this.api.cancel(this.required().transactionId), generation); }

  /** Clears only completed or definitively rejected payment state for the current customer. */
  clear(customerId: number): void { this.persist(customerId, null); this.storeId(customerId, null); this.reset(); }
  reset(): void { ++this.generation; this.request.set(null); this.current.set(null); this.busy.set(false); }

  private required(): PaymentCheckout { const row = this.current(); if (!row) throw new Error('No payment is in progress.'); return row; }
  private update(row: PaymentCheckout, generation: number): PaymentCheckout { this.checkGeneration(generation); this.current.set(row); return row; }
  private checkGeneration(generation: number): void { if (generation !== this.generation) throw new Error('Checkout session changed.'); }
  private key(customerId: number): string { return `inkers.checkout.payment.${customerId}`; }
  private readId(customerId: number): string | null { try { return sessionStorage.getItem(this.key(customerId) + '.id'); } catch { return null; } }
  private storeId(customerId: number, id: string | null): void {
    try { if (id) sessionStorage.setItem(this.key(customerId) + '.id', id); else sessionStorage.removeItem(this.key(customerId) + '.id'); } catch { /* Active server transaction is still recoverable. */ }
  }
  private readRequest(customerId: number): CheckoutRequest | null {
    try { return JSON.parse(sessionStorage.getItem(this.key(customerId)) || 'null'); } catch { return null; }
  }
  private persist(customerId: number, value: CheckoutRequest | null): void {
    try { if (value) sessionStorage.setItem(this.key(customerId), JSON.stringify(value)); else sessionStorage.removeItem(this.key(customerId)); } catch { /* Server-owned payment remains recoverable. */ }
  }
}
