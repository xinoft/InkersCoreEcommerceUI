import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { switchMap, timeout } from 'rxjs';

export interface ContactMessage { name: string; email: string; phone: string; subject: string; message: string; website: string; }
/** Keeps contact submission and its anonymous antiforgery challenge on the storefront API boundary. */
@Injectable({ providedIn: 'root' })
export class ContactService {
  private readonly http = inject(HttpClient);
  /** Reuses the supplied operation identity when recovering an uncertain submission. */
  submit(message: ContactMessage, operationId: string) {
    return this.http.get<{ csrfToken: string }>('/api/ecommerce/contact/challenge').pipe(
      switchMap(challenge => this.http.post<{ reference: string }>('/api/ecommerce/contact', { ...message, operationId },
        { headers: { 'X-Storefront-CSRF': challenge.csrfToken } })), timeout(20000));
  }
}
