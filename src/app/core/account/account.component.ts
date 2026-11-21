import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CustomerAuthService } from '../../shared/services/customer-auth.service';
import { TemplatePage } from '../template-page';
/** Displays the authenticated account with the template profile navigation. */
@Component({ selector: 'app-account', standalone: false, templateUrl: './account.component.html', styleUrl: './account.component.css', changeDetection: ChangeDetectionStrategy.OnPush })
export class AccountComponent extends TemplatePage {
  readonly auth = inject(CustomerAuthService);
  protected override readonly pageTitle = 'My account';
  constructor() { super(); void this.auth.restoreSession(); }
}

