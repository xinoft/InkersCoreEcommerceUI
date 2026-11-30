import { WishlistService } from '../services/wishlist.service';
import { ProductComparisonService } from '../services/product-comparison.service';
import { inject } from '@angular/core';
import { CartService } from '../services/cart.service';
import { Component, ChangeDetectionStrategy, input } from '@angular/core';
import { StorefrontPage } from '../models/storefront-page';

@Component({
 selector: 'app-header-navigation',
 standalone: false,
 templateUrl: './header-navigation.component.html',
 styleUrl: './header-navigation.component.css',
 changeDetection: ChangeDetectionStrategy.OnPush,
 preserveWhitespaces: true,
})
export class HeaderNavigationComponent {
 readonly comparison = inject(ProductComparisonService);
 readonly wishlist = inject(WishlistService);
 readonly cart = inject(CartService);
 readonly variant = input<StorefrontPage>('home');
 readonly kind = input('');
}
