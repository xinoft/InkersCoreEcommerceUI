import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { DeliveryAddress, NewDeliveryAddress } from '../models/checkout';
export interface AddressBook { addresses: DeliveryAddress[]; defaultId: number | null; csrfToken: string; }
/** Uses private account-address endpoints with request tokens for every mutation. */
@Injectable({providedIn:'root'})
export class AddressBookService {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/ecommerce/addresses';
  private csrf = '';
  /** Reads the account's saved addresses and refreshes its CSRF token. */
  async read(): Promise<AddressBook> {
    const result = await firstValueFrom(this.http.get<AddressBook>(this.base).pipe(timeout(15000)));
    this.csrf = result.csrfToken; return result;
  }
  /** Saves a new or existing address, using only its identifier in the URL. */
  save(address: NewDeliveryAddress, id?: number): Promise<void> { return this.write(id ? 'PUT' : 'POST', id ? '/' + id : '', address); }
  /** Removes an owned saved address. */
  remove(id: number): Promise<void> { return this.write('DELETE', '/' + id); }
  /** Sets the account's default address. */
  setDefault(id: number): Promise<void> { return this.write('PUT', '/' + id + '/default'); }
  /** Ensures CSRF initialization before sending a protected mutation. */
  private async write(method: string, path: string, body?: unknown): Promise<void> {
    if (!this.csrf) await this.read();
    await firstValueFrom(this.http.request<void>(method, this.base + path, { body, headers: { 'X-Storefront-CSRF': this.csrf } }).pipe(timeout(15000)));
  }
}
