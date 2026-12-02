import { AddressBookService } from '../../../shared/services/address-book.service';
import { ChangeDetectionStrategy, Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CheckoutService } from '../../../shared/services/checkout.service';
import { AddressLocation, DeliveryAddress } from '../../../shared/models/checkout';
import { StorefrontCustomer } from '../../../shared/services/customer-auth.service';

@Component({
  selector: 'app-checkout-address', imports: [ReactiveFormsModule],
  templateUrl: './checkout-address.component.html', styleUrl: './checkout-address.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {'[class.compact-address]':'compact()'},
})
export class CheckoutAddressComponent implements OnInit {
  readonly initial = input<DeliveryAddress | null>(null);
  readonly accountMode = input(false);
  readonly compact = input(false);
  private readonly addressBook = inject(AddressBookService);
  readonly customer = input.required<StorefrontCustomer>();
  readonly saved = output<DeliveryAddress>();
  readonly cancelled = output<void>();
  private readonly api = inject(CheckoutService);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly countries = signal<AddressLocation[]>([]);
  readonly states = signal<AddressLocation[]>([]);
  readonly cities = signal<AddressLocation[]>([]);
  private countrySequence = 0;
  private stateSequence = 0;
  private text(max: number, required = false) {
    return new FormControl('', { nonNullable: true, validators: [Validators.maxLength(max), ...(required ? [Validators.required, Validators.pattern(/\S/)] : [])] });
  }
  readonly form = new FormGroup({
    name: this.text(40, true), phone: this.text(14, true), line1: this.text(50, true),
    line2: this.text(50), line3: this.text(50), pincode: this.text(8, true),
    countryId: new FormControl<number | null>(null), stateId: new FormControl<number | null>(null), cityId: new FormControl<number | null>(null),
  });
  ngOnInit(): void {
    const c = this.customer();
    this.form.patchValue({ name: [c.firstName, c.lastName].filter(Boolean).join(' '), phone: c.phone ?? '' });
    void this.initializeForm();
  }
  /** Restores address fields and their dependent geographic options for editing. */
  private async initializeForm(): Promise<void> {
    await this.loadCountries();
    const address = this.initial();
    if (!address) return;
    this.form.patchValue({ ...address, line2: address.line2 || '', line3: address.line3 || '' });
    try {
      if (address.countryId) this.states.set(await this.api.locations('states', address.countryId));
      if (address.stateId) this.cities.set(await this.api.locations('cities', address.stateId));
    } catch (error) { this.error.set(this.api.message(error)); }
  }
  async loadCountries(): Promise<void> {
    try { this.countries.set(await this.api.locations('countries')); }
    catch (e) { this.error.set(this.api.message(e)); }
  }
  async countryChanged(): Promise<void> {
    const sequence = ++this.countrySequence; ++this.stateSequence;
    this.form.patchValue({ stateId: null, cityId: null }); this.states.set([]); this.cities.set([]);
    const id = this.form.controls.countryId.value;
    if (id == null) return;
    try { const rows = await this.api.locations('states', id); if (sequence === this.countrySequence) this.states.set(rows); }
    catch (e) { if (sequence === this.countrySequence) this.error.set(this.api.message(e)); }
  }
  async stateChanged(): Promise<void> {
    const sequence = ++this.stateSequence; this.form.patchValue({ cityId: null }); this.cities.set([]);
    const id = this.form.controls.stateId.value;
    if (id == null) return;
    try { const rows = await this.api.locations('cities', id); if (sequence === this.stateSequence) this.cities.set(rows); }
    catch (e) { if (sequence === this.stateSequence) this.error.set(this.api.message(e)); }
  }
  async save(): Promise<void> {
    if (this.busy()) return;
    if (this.form.invalid) { this.form.markAllAsTouched(); this.error.set('Please complete the required delivery details.'); return; }
    this.busy.set(true); this.error.set('');
    try {
      const fields = this.form.getRawValue();
      if (this.accountMode()) {
        await this.addressBook.save(fields, this.initial()?.id);
        this.saved.emit({ ...fields, id: this.initial()?.id || 0 });
      } else this.saved.emit(await this.api.addAddress(fields));
    }
    catch (e) { this.error.set(this.api.message(e)); }
    finally { this.busy.set(false); }
  }
}
