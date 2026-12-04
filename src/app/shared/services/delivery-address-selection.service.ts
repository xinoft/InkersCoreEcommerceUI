import { Injectable, signal } from '@angular/core';
import { DeliveryAddress } from '../models/checkout';

/** Retains a customer's selected delivery address across cart and checkout navigation. */
@Injectable({ providedIn: 'root' })
export class DeliveryAddressSelectionService {
  private readonly choice = signal<{ customerId: number; addressId: number } | null>(null);

  /** Remembers an address for the current account without changing the saved default. */
  select(customerId: number, addressId: number | null): void {
    this.choice.set(addressId === null ? null : { customerId, addressId });
  }

  /** Resolves only available addresses from the customer's freshly loaded address book. */
  resolve(customerId: number, addresses: DeliveryAddress[], defaultId: number | null, preferred?: number | null): number | null {
    const remembered = this.selectedAddress(customerId);
    return [preferred, remembered, defaultId].find(id => addresses.some(row => row.id === id)) ?? addresses[0]?.id ?? null;
  }

  /** Removes the current session's preference when the customer signs out. */
  clear(): void { this.choice.set(null); }

  /** Returns the selected address only for the current customer and tracks selection changes. */
  selectedAddress(customerId: number): number | null {
    const choice = this.choice();
    return choice?.customerId === customerId ? choice.addressId : null;
  }
}
