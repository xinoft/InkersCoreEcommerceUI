import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { CustomerAuthService } from '../services/customer-auth.service';
/** Shares the template account navigation across profile and order-history screens. */
@Component({ selector: 'app-account-sidebar', standalone: false, templateUrl: './account-sidebar.component.html', changeDetection: ChangeDetectionStrategy.OnPush })
export class AccountSidebarComponent {
  readonly auth = inject(CustomerAuthService);
  readonly orderCount = input<number | null>(null);
  readonly error = signal('');
  /** Signs out through the existing authenticated flow and reports failures. */
  async logout(): Promise<void> {
    try { await this.auth.logout(); } catch { this.error.set('Unable to sign out. Please try again.'); }
  }
}
