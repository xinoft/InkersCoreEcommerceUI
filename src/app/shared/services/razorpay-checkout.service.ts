import { Injectable } from '@angular/core';
import { PaymentCheckout, RazorpayCallback } from '../models/payment';

interface RazorpayOptions {
  key: string; amount: number; currency: string; order_id: string;
  handler: (result: RazorpayCallback) => void; modal: { ondismiss: () => void };
  name: string; description: string;
}
interface RazorpayModal { open(): void; }
type RazorpayConstructor = new(options: RazorpayOptions) => RazorpayModal;
type RazorpayWindow = Window & { Razorpay?: RazorpayConstructor };

/** Loads Razorpay's hosted checkout once; no payment instruments or secrets pass through our frontend. */
@Injectable({ providedIn: 'root' })
export class RazorpayCheckoutService {
  private loading?: Promise<RazorpayConstructor>;

  async open(payment: PaymentCheckout): Promise<RazorpayCallback | null> {
    if (!payment.keyId || !payment.razorpayOrderId) throw new Error('Payment is not ready. Check its status.');
    const constructor = await this.load();
    return new Promise(resolve => new constructor(this.options(payment, resolve)).open());
  }

  private options(payment: PaymentCheckout, complete: (result: RazorpayCallback | null) => void): RazorpayOptions {
    return { key: payment.keyId!, amount: payment.amount, currency: payment.currency, order_id: payment.razorpayOrderId!,
      name: 'Hugzy', description: 'Order payment', handler: complete, modal: { ondismiss: () => complete(null) } };
  }

  /** Reuses the existing script and permits a retry after a blocked or failed network request. */
  private load(): Promise<RazorpayConstructor> {
    const existing = (window as RazorpayWindow).Razorpay;
    if (existing) return Promise.resolve(existing);
    return this.loading ??= this.loadScript().catch(error => { this.loading = undefined; throw error; });
  }

  private loadScript(): Promise<RazorpayConstructor> {
    return new Promise((resolve, reject) => this.appendScript(resolve, reject));
  }

  private appendScript(resolve: (value: RazorpayConstructor) => void, reject: (error: Error) => void): void {
    const script = this.createScript();
    this.attachHandlers(script, resolve, reject);
    document.head.appendChild(script);
  }

  private createScript(): HTMLScriptElement {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'; script.async = true;
    return script;
  }

  private attachHandlers(script: HTMLScriptElement, resolve: (value: RazorpayConstructor) => void, reject: (error: Error) => void): void {
    const timer = setTimeout(() => this.failScript(script, reject), 15000);
    script.onload = () => this.loadedScript(script, timer, resolve, reject);
    script.onerror = () => { clearTimeout(timer); this.failScript(script, reject); };
  }

  private loadedScript(script: HTMLScriptElement, timer: ReturnType<typeof setTimeout>, resolve: (value: RazorpayConstructor) => void, reject: (error: Error) => void): void {
    clearTimeout(timer);
    const constructor = (window as RazorpayWindow).Razorpay;
    if (constructor) resolve(constructor); else this.failScript(script, reject);
  }

  private failScript(script: HTMLScriptElement, reject: (error: Error) => void): void {
    script.remove();
    reject(new Error('Online checkout could not load. Check payment status before retrying.'));
  }
}
