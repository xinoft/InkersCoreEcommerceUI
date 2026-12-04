import { inject } from '@angular/core';
import { CartService } from '../services/cart.service';
import { CartDeliveryEstimateService } from '../services/cart-delivery-estimate.service';
import { Component, ChangeDetectionStrategy, input } from '@angular/core';
import { StorefrontPage } from '../models/storefront-page';

@Component({
 selector: 'app-side-cart',
 standalone: false,
 templateUrl: './side-cart.component.html',
 styleUrl: './side-cart.component.css',
 changeDetection: ChangeDetectionStrategy.OnPush,
 preserveWhitespaces: true,
})
export class SideCartComponent {
 readonly cart = inject(CartService);
 readonly delivery = inject(CartDeliveryEstimateService);
 readonly variant = input<StorefrontPage>('home');
 readonly kind = input('');
 closeCart(event: MouseEvent): void {
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  (event.currentTarget as HTMLElement).closest('.rbt-cart-side-menu')?.classList.remove('side-menu-active');
 }
}
