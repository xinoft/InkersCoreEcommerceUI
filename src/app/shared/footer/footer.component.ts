import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { SocialLinksService } from '../services/social-links.service';

/** Shared storefront footer with horizontal policy navigation, contact access and social links. */
@Component({
 selector: 'app-footer',
 standalone: false,
 templateUrl: './footer.component.html',
 styleUrl: './footer.component.css',
 changeDetection: ChangeDetectionStrategy.OnPush,
 preserveWhitespaces: true,
})
export class FooterComponent {
 readonly socialLinks = inject(SocialLinksService).links;
}
