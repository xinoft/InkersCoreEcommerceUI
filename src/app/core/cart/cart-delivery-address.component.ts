import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CustomerAuthService } from '../../shared/services/customer-auth.service';
import { AddressBookService } from '../../shared/services/address-book.service';
import { DeliveryAddressSelectionService } from '../../shared/services/delivery-address-selection.service';
import { DeliveryAddress } from '../../shared/models/checkout';
import { CheckoutAddressComponent } from '../checkout/checkout-address/checkout-address.component';

/** Selects and manages saved delivery addresses from the cart without changing the order totals. */
@Component({
  selector: 'app-cart-delivery-address',
  imports: [CheckoutAddressComponent, RouterLink],
  templateUrl: './cart-delivery-address.component.html',
  styleUrl: './cart-delivery-address.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CartDeliveryAddressComponent {
  readonly auth = inject(CustomerAuthService);
  private readonly book = inject(AddressBookService);
  private readonly selection = inject(DeliveryAddressSelectionService);
  readonly addresses = signal<DeliveryAddress[]>([]);
  readonly selectedId = signal<number | null>(null);
  readonly defaultId = signal<number | null>(null);
  readonly selected = computed(() => this.addresses().find(row => row.id === this.selectedId()));
  readonly editing = signal<DeliveryAddress | null | undefined>(undefined);
  readonly loading = signal(false);
  readonly ready = signal(false);
  readonly error = signal('');
  private version = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => ++this.version);
    effect(() => {
      const customer = this.auth.customer();
      untracked(() => this.resetAccount(customer?.id));
    });
    void this.auth.restoreSession().finally(() => this.ready.set(true));
  }

  /** Resets private state and invalidates late responses on account changes. */
  private resetAccount(customerId?: number): void {
    ++this.version;
    this.clearAddresses();
    this.clearEditor();
    if (customerId) void this.load();
    else if (this.ready()) this.selection.clear();
  }

  /** Removes list and selection values when the account changes. */
  private clearAddresses(): void {
    this.addresses.set([]); this.selectedId.set(null); this.defaultId.set(null);
  }

  /** Clears the old account's form and request state. */
  private clearEditor(): void {
    this.editing.set(undefined); this.error.set(''); this.loading.set(false);
  }

  /** Refreshes saved addresses and resolves the preferred selection against current ownership. */
  async load(preferred?: number): Promise<void> {
    const customerId = this.auth.customer()?.id;
    if (!customerId) return;
    const version = ++this.version;
    this.startRequest();
    await this.runRequest(version, () => this.readAddresses(customerId, version, preferred), 'Unable to load addresses. Please try again.');
  }

  /** Prevents stale account responses from populating the current list. */
  private async readAddresses(customerId:number, version:number, preferred?:number): Promise<void> {
    const result = await this.book.read();
    if (version === this.version) this.loaded(customerId, result.addresses, result.defaultId, preferred);
  }

  /** Shows the current request state without changing the selected address. */
  private startRequest():void {
    this.loading.set(true); this.error.set('');
  }

  /** Balances loading and error state for the active account only. */
  private async runRequest(version:number, action:()=>Promise<void>, message:string):Promise<void> {
    try {
      await action();
    } catch {
      this.requestFailed(version,message);
    } finally {
      this.finishRequest(version);
    }
  }

  /** Keeps errors from a previous customer out of the current cart. */
  private requestFailed(version:number,message:string):void {
    if (version === this.version) this.error.set(message);
  }

  /** Releases the active request without interfering with a newer reload. */
  private finishRequest(version:number):void {
    if (version === this.version) this.loading.set(false);
  }

  /** Publishes only the current account's saved addresses and selected identity. */
  private loaded(customerId: number, rows: DeliveryAddress[], defaultId: number | null, preferred?: number): void {
    this.addresses.set(rows); this.defaultId.set(defaultId);
    this.selectAddress(this.selection.resolve(customerId, rows, defaultId, preferred));
  }

  /** Remembers a valid delivery address without altering the account default. */
  selectAddress(id: number | null): void {
    const customerId = this.auth.customer()?.id;
    if (!customerId || (id !== null && !this.addresses().some(row => row.id === id))) return;
    this.selectedId.set(id);
    this.selection.select(customerId, id);
  }

  /** Closes the shared address editor and selects the saved address after a refresh. */
  saved(address: DeliveryAddress): void {
    this.editing.set(undefined);
    void this.load(address.id);
  }

  /** Updates the saved default or removes the selected address after confirmation. */
  async change(row: DeliveryAddress, remove = false): Promise<void> {
    if (!this.canChange(row,remove)) return;
    const version = this.version;
    this.startRequest();
    await this.runRequest(version, () => this.updateAddress(row.id, remove, version), 'Unable to update this address. Please try again.');
  }

  /** Requires explicit confirmation for a currently owned address removal. */
  private canChange(row:DeliveryAddress,remove:boolean):boolean {
    if (this.loading() || !this.addresses().some(address => address.id === row.id)) return false;
    return !remove || confirm('Remove this saved address?');
  }

  /** Refreshes only after the current account's approved mutation succeeds. */
  private async updateAddress(id:number,remove:boolean,version:number):Promise<void> {
    await (remove ? this.book.remove(id) : this.book.setDefault(id));
    if (version === this.version) await this.load(remove ? undefined : id);
  }
}
