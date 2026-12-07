import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { CheckoutRequest } from '../models/checkout';
import { PaymentCheckout, PaymentMethods, RazorpayCallback } from '../models/payment';
import { CheckoutService } from './checkout.service';

/** Protected storefront adapter for persistent payments; amounts never originate in the browser. */
@Injectable({ providedIn: 'root' })
export class CheckoutPaymentApi {
  private readonly http = inject(HttpClient);
  private readonly checkout = inject(CheckoutService);
  private readonly base = '/api/ecommerce/payments';

  methods(): Promise<PaymentMethods> { return firstValueFrom(this.http.get<PaymentMethods>(this.base + '/methods').pipe(timeout(15000))); }
  active(): Promise<PaymentCheckout | null> { return firstValueFrom(this.http.get<PaymentCheckout | null>(this.base + '/active').pipe(timeout(15000))); }
  read(id: string): Promise<PaymentCheckout> { return firstValueFrom(this.http.get<PaymentCheckout>(this.base + '/' + id).pipe(timeout(15000))); }
  begin(request: CheckoutRequest): Promise<PaymentCheckout> { return this.post('/razorpay', request); }
  refresh(id: string): Promise<PaymentCheckout> { return this.post('/' + id + '/refresh', {}); }
  cancel(id: string): Promise<PaymentCheckout> { return this.post('/' + id + '/cancel', {}); }
  verify(id: string, callback: RazorpayCallback): Promise<PaymentCheckout> {
    return this.post('/' + id + '/verify', { paymentId: callback.razorpay_payment_id, orderId: callback.razorpay_order_id, signature: callback.razorpay_signature });
  }

  /** Mutations refresh session-bound CSRF and retain the same transaction ID on uncertain responses. */
  private async post(path: string, body: unknown): Promise<PaymentCheckout> {
    const csrf = await this.checkout.paymentToken();
    return firstValueFrom(this.http.post<PaymentCheckout>(this.base + path, body, { headers: { 'X-Storefront-CSRF': csrf } }).pipe(timeout(60000)));
  }
}
