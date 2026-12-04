import { Component, ChangeDetectionStrategy, computed, inject, input } from '@angular/core';
import { StorefrontPage } from '../models/storefront-page';
import { CartService } from '../services/cart.service';

@Component({
 selector: 'app-similar-products',
 standalone: false,
 templateUrl: './similar-products.component.html',
 styleUrl: './similar-products.component.css',
 changeDetection: ChangeDetectionStrategy.OnPush,
 preserveWhitespaces: true,
})
export class SimilarProductsComponent {
 readonly variant = input<StorefrontPage>('home');
 readonly kind = input('');
 private readonly cart = inject(CartService);

 /** Stable distinct product IDs prevent quantity changes from re-sampling the recommendations. */
 readonly productIds = computed(() => [...new Set(this.cart.items().map(line => line.product.id))].sort((a, b) => a - b));
}
