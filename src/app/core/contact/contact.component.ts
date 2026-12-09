import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { SharedModule } from '../../shared/shared.module';
import { TemplatePage } from '../template-page';
import { ContactMessage, ContactService } from './contact.service';
import { STORE_CONTACT_ADDRESS } from '../../shared/models/store-contact-details';

/** Adapts the supplied contact template into a validated, durable support-ticket form. */
@Component({ selector: 'app-contact', imports: [ReactiveFormsModule, RouterModule, SharedModule],
  templateUrl: './contact.component.html', styleUrl: './contact.component.css', changeDetection: ChangeDetectionStrategy.OnPush })
export class ContactComponent extends TemplatePage {
  readonly address = STORE_CONTACT_ADDRESS;
  protected override readonly pageTitle = 'Contact us · Hugzy Weaves';
  private readonly api = inject(ContactService);
  private readonly destroy = inject(DestroyRef);
  private readonly fb = inject(FormBuilder).nonNullable;
  readonly busy = signal(false);
  readonly error = signal('');
  readonly reference = signal('');
  readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(100), Validators.pattern(/\S/)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    phone: ['', [Validators.maxLength(25), Validators.pattern(/^[+\d()\- ]*$/)]],
    subject: ['', [Validators.required, Validators.maxLength(150), Validators.pattern(/\S/)]],
    message: ['', [Validators.required, Validators.maxLength(3000), Validators.pattern(/\S/)]],
    website: [''],
  });
  private operationId = '';
  private submittedPayload = '';

  /** Submits once, preserves retry identity on failure and clears fields only after durable receipt. */
  submit(): void {
    if (this.busy()) return;
    if (!this.readyToSend()) return;
    this.send(this.form.getRawValue());
  }
  /** Marks required controls and reports invalid input before making any network request. */
  private readyToSend(): boolean {
    this.form.markAllAsTouched();
    if (this.form.valid) return true;
    this.error.set('Please complete the required fields and enter a valid email and phone number.');
    return false;
  }
  /** Keeps the retry key stable until content changes or durable receipt is confirmed. */
  private prepareOperation(value: ContactMessage): void {
    const payload = JSON.stringify(value);
    if (payload !== this.submittedPayload || !this.operationId) this.operationId = crypto.randomUUID();
    this.submittedPayload = payload;
  }
  /** Balances form state on response, timeout and navigation cancellation. */
  private send(value: ContactMessage): void {
    this.beginSending(value);
    this.api.submit(value, this.operationId).pipe(takeUntilDestroyed(this.destroy),
      finalize(() => { this.busy.set(false); this.form.enable(); })).subscribe({
      next: result => this.received(result.reference),
      error: error => this.error.set(this.failure(error)),
    });
  }
  /** Clears previous feedback and freezes controls while the request is outstanding. */
  private beginSending(value: ContactMessage): void {
    this.prepareOperation(value);
    this.reference.set(''); this.error.set('');
    this.busy.set(true); this.form.disable();
  }
  /** Clears completed content while leaving the ticket reference available for follow-up. */
  private received(reference: string): void {
    this.reference.set(reference); this.form.reset(); this.operationId = ''; this.submittedPayload = '';
  }
  /** Offers safe retry feedback without discarding the customer's message. */
  private failure(error: unknown): string {
    if (error instanceof HttpErrorResponse && error.status === 429) return 'Too many requests. Please wait a few minutes, or contact us by email or phone.';
    if (error instanceof HttpErrorResponse && error.error?.message) return error.error.message;
    return 'We could not confirm receipt. Your message is still here; please try again, or email us.';
  }
}
