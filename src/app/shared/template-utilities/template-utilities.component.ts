import { WishlistService } from '../services/wishlist.service';
import { ProductComparisonService } from '../services/product-comparison.service';
import { Component, ChangeDetectionStrategy, inject, input } from '@angular/core';
import { StorefrontPage } from '../models/storefront-page';

@Component({
 selector: 'app-template-utilities',
 standalone: false,
 templateUrl: './template-utilities.component.html',
 styleUrl: './template-utilities.component.css',
 changeDetection: ChangeDetectionStrategy.OnPush,
 preserveWhitespaces: true,
})
export class TemplateUtilitiesComponent {
 readonly comparison = inject(ProductComparisonService);
 readonly wishlist = inject(WishlistService);
 readonly variant = input<StorefrontPage>('home');
 readonly kind = input('');
}
