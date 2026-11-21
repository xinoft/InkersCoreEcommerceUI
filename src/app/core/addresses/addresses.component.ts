import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { CustomerAuthService } from '../../shared/services/customer-auth.service';
import { AddressBookService } from '../../shared/services/address-book.service';
import { DeliveryAddress } from '../../shared/models/checkout';
import { TemplatePage } from '../template-page';
/** Manages the signed-in customer's address book independently of checkout. */
@Component({selector:'app-account-addresses',standalone:false,templateUrl:'./addresses.component.html',styleUrl:'./addresses.component.css',changeDetection:ChangeDetectionStrategy.OnPush})
export class AddressesComponent extends TemplatePage {
  readonly auth = inject(CustomerAuthService);
  private readonly api = inject(AddressBookService);
  protected override readonly pageTitle = 'My addresses';
  readonly rows = signal<DeliveryAddress[]>([]);
  readonly defaultId = signal<number | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly editing = signal<DeliveryAddress | null | undefined>(undefined);
  private version = 0;
  constructor() {
    super();
    effect(() => { const customer = this.auth.customer(); untracked(() => {
      this.version++; this.rows.set([]); this.defaultId.set(null); this.editing.set(undefined); this.busy.set(false); this.error.set('');
      if (customer) void this.load();
    }); });
    inject(DestroyRef).onDestroy(() => this.version++);
    void this.auth.restoreSession();
  }
  /** Loads the current account while rejecting late responses after account changes. */
  async load(): Promise<void> {
    const version = ++this.version; this.busy.set(true);
    try { const result = await this.api.read(); if (version === this.version) { this.rows.set(result.addresses); this.defaultId.set(result.defaultId); } }
    catch { if (version === this.version) this.error.set('Unable to load addresses. Please try again.'); }
    finally { if (version === this.version) this.busy.set(false); }
  }
  /** Closes the editor and reloads saved addresses. */
  saved(): void { this.editing.set(undefined); void this.load(); }
  /** Confirms removal or selects a default and refreshes the private list. */
  async change(row: DeliveryAddress, remove = false): Promise<void> {
    if (this.busy() || (remove && !confirm('Remove this saved address?'))) return;
    const version = this.version; this.busy.set(true); this.error.set('');
    try { await (remove ? this.api.remove(row.id) : this.api.setDefault(row.id)); if (version === this.version) await this.load(); }
    catch { if (version === this.version) this.error.set('Unable to update this address. Please reload and try again.'); }
    finally { if (version === this.version) this.busy.set(false); }
  }
}

