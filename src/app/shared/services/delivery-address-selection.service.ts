import { Injectable } from '@angular/core';
import { DeliveryAddress } from '../models/checkout';

/** Retains a customer's selected delivery address across cart and checkout navigation. */
@Injectable({ providedIn: 'root' })
export class DeliveryAddressSelectionService {
  private choice: { customerId: number; addressId: number } | null = null;

  /** Remembers an address for the current account without changing the saved default. */
  select(customerId: number, addressId: number | null): void {
    this.choice = addressId === null ? null : { customerId, addressId };
  }

  /** Resolves only available addresses from the customer's freshly loaded address book. */
  resolve(customerId: number, addresses: DeliveryAddress[], defaultId: number | null, preferred?: number | null): number | null {
    const remembered = this.choice?.customerId === customerId ? this.choice.addressId : null;
    return [preferred, remembered, defaultId].find(id => addresses.some(row => row.id === id)) ?? addresses[0]?.id ?? null;
  }

  /** Removes the current session's preference when the customer signs out. */
  clear(): void { this.choice = null; }
}
