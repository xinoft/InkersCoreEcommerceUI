import { Component, ChangeDetectionStrategy, input, inject } from '@angular/core';
import { StorefrontPage } from '../models/storefront-page';
import { SocialLinksService } from '../services/social-links.service';

@Component({
 selector: 'app-side-navigation',
 standalone: false,
 templateUrl: './side-navigation.component.html',
 styleUrl: './side-navigation.component.css',
 changeDetection: ChangeDetectionStrategy.OnPush,
 preserveWhitespaces: true,
})
export class SideNavigationComponent {
 readonly socialLinks = inject(SocialLinksService).links;
 readonly variant = input<StorefrontPage>('home');
 readonly kind = input('');
}
