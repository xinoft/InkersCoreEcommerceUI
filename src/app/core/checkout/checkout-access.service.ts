import { Injectable, inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { CartService } from '../../shared/services/cart.service';
import { firstValueFrom, timeout } from 'rxjs';
import { CustomerAuthService } from '../../shared/services/customer-auth.service';
import { CheckoutPaymentApi } from '../../shared/services/checkout-payment-api.service';
import { CheckoutService } from '../../shared/services/checkout.service';
import { PaymentCheckout, PaymentStatus } from '../../shared/models/payment';

/** Requires a freshly verified nonempty cart, except when recovering a server-confirmed checkout. */
@Injectable({ providedIn: 'root' })
export class CheckoutAccessService {
  private readonly http = inject(HttpClient);
  private readonly cart = inject(CartService);
  private readonly auth = inject(CustomerAuthService);
  private readonly payments = inject(CheckoutPaymentApi);
  private readonly checkout = inject(CheckoutService);

  /** Waits for session/cart loading before deciding, avoiding false empty-cart redirects on reload. */
  async canEnter(): Promise<boolean> {
    await this.auth.restoreSession();
    if (await this.hasCartItems()) return true;
    const customer = this.auth.customer();
    return customer ? this.recoverable(customer.id) : false;
  }

  /** Verifies server cart contents without trusting stale in-memory rows after a failed request. */
  private async hasCartItems(): Promise<boolean> {
    try {
      await this.cart.initialLoad;
      const cart = await firstValueFrom(this.http.get<{ items: unknown[] }>('/api/ecommerce/cart').pipe(timeout(15000)));
      return Array.isArray(cart.items) && cart.items.length > 0;
    } catch { return false; }
  }

  /** Verifies recovery with protected read-only APIs; browser storage alone never grants access. */
  private async recoverable(customer: number): Promise<boolean> {
    try {
      return await this.onlineRecovery(customer) || await this.savedOrder(customer);
    } catch { return false; }
  }

  /** Checks active or stored online attempts before looking for a COD receipt. */
  private async onlineRecovery(customer: number): Promise<boolean> {
    return this.validPayment(await this.payments.active()) || await this.savedPayment(customer);
  }

  /** Retains unresolved payments and completed receipts, excluding closed unpaid transactions. */
  private validPayment(payment: PaymentCheckout | null): boolean {
    if (!payment?.transactionId) return false;
    return !!payment.order || ![PaymentStatus.Cancelled, PaymentStatus.Expired].includes(payment.status);
  }

  /** Checks a stored online operation against the authenticated server-side transaction. */
  private async savedPayment(customer: number): Promise<boolean> {
    const key = `inkers.checkout.payment.${customer}`;
    const id = this.readId(key + '.id') || this.readOperation(key);
    if (!id) return false;
    try { return this.validPayment(await this.payments.read(id)); } catch { return false; }
  }

  /** Allows recovery of an uncertain COD response only when the server confirms an existing order. */
  private async savedOrder(customer: number): Promise<boolean> {
    const id = this.readOperation(`inkers.checkout.pending.${customer}`);
    if (!id) return false;
    try { return (await this.checkout.find(id)).id > 0; } catch { return false; }
  }

  private readId(key: string): string | null { try { return sessionStorage.getItem(key); } catch { return null; } }
  private readOperation(key: string): string | null {
    try { const id = JSON.parse(this.readId(key) || 'null')?.operationId; return typeof id === 'string' ? id : null; }
    catch { return null; }
  }
}

/** Prevents direct and legacy checkout URLs from mounting a new checkout with an empty cart. */
export const checkoutCartGuard: CanActivateFn = async () => {
  const access = inject(CheckoutAccessService), router = inject(Router);
  return await access.canEnter() ? true : router.createUrlTree(['/cart']);
};
