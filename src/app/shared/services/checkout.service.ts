import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { AddressLocation, CheckoutOrder, CheckoutQuote, CheckoutRequest, DeliveryAddress, NewDeliveryAddress } from '../models/checkout';

@Injectable({ providedIn: 'root' })
export class CheckoutService {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/ecommerce/checkout';
  private csrf = '';
  defaultAddressId: number | null = null;
  async addresses(): Promise<DeliveryAddress[]> {
    const result = await firstValueFrom(this.http.get<{ addresses: DeliveryAddress[]; defaultId?: number | null; csrfToken: string }>(this.base + '/addresses').pipe(timeout(15000)));
    this.csrf = result.csrfToken; this.defaultAddressId = result.defaultId ?? null; return result.addresses;
  }
  async quote(addressId?: number | null): Promise<CheckoutQuote> {
    const params: Record<string, string> = addressId == null ? {} : { addressId: String(addressId) };
    const result = await firstValueFrom(this.http.get<{ quote: CheckoutQuote; csrfToken: string }>(this.base, { params }).pipe(timeout(15000)));
    this.csrf = result.csrfToken; return result.quote;
  }
  async addAddress(address: NewDeliveryAddress): Promise<DeliveryAddress> {
    if (!this.csrf) await this.addresses();
    return firstValueFrom(this.http.post<DeliveryAddress>(this.base + '/addresses', address, { headers: { 'X-Storefront-CSRF': this.csrf } }).pipe(timeout(15000)));
  }
  locations(kind: 'countries' | 'states' | 'cities', parentId?: number): Promise<AddressLocation[]> {
    const params: Record<string, string> = parentId == null ? {} : { [kind === 'states' ? 'countryId' : 'stateId']: String(parentId) };
    return firstValueFrom(this.http.get<AddressLocation[]>(this.base + '/' + kind, { params }).pipe(timeout(15000)));
  }
  async place(request: CheckoutRequest): Promise<CheckoutOrder> {
    // Refresh the token for the current customer after any sign-in/session transition.
    await this.addresses();
    return firstValueFrom(this.http.post<CheckoutOrder>(this.base + '/orders', request, { headers: { 'X-Storefront-CSRF': this.csrf } }).pipe(timeout(30000)));
  }
  find(operationId: string): Promise<CheckoutOrder> {
    return firstValueFrom(this.http.get<CheckoutOrder>(this.base + '/orders/' + operationId).pipe(timeout(15000)));
  }
  /** Refreshes and returns the session-specific antiforgery token for online payment mutations. */
  async paymentToken(): Promise<string> {
    await this.addresses();
    return this.csrf;
  }
  message(error: unknown): string {
    return error instanceof HttpErrorResponse ? this.httpMessage(error) : 'We could not confirm your request. Please retry; the same order will not be placed twice.';
  }

  private httpMessage(error: HttpErrorResponse): string {
    if (error.status === 401) return 'Your session expired. Please sign in again to checkout.';
    return error.error?.message || this.statusMessage(error.status);
  }

  private statusMessage(status: number): string {
    const messages: Record<number, string> = { 403: 'Please refresh checkout and try again.', 400: 'Please check the address details and try again.' };
    return messages[status] ?? 'We could not confirm your request. Please retry; the same order will not be placed twice.';
  }
}
