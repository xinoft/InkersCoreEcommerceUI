import { inject } from '@angular/core';
import { ProductQuickViewService } from '../services/product-quick-view.service';
import { Component, ChangeDetectionStrategy, input } from '@angular/core';
import { StorefrontPage } from '../models/storefront-page';

@Component({
 selector: 'app-template-overlays',
 standalone: false,
 templateUrl: './template-overlays.component.html',
 styleUrl: './template-overlays.component.css',
 changeDetection: ChangeDetectionStrategy.OnPush,
 preserveWhitespaces: true,
})
export class TemplateOverlaysComponent {
 readonly quickView = inject(ProductQuickViewService);
 readonly variant = input<StorefrontPage>('home');
 readonly kind = input('');
}
