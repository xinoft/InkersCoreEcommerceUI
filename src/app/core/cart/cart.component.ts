import { afterRenderEffect, ElementRef, inject, viewChildren } from '@angular/core';
import { CartService } from '../../shared/services/cart.service';
import { CartDeliveryEstimateService } from '../../shared/services/cart-delivery-estimate.service';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { TemplatePage } from '../template-page';

@Component({
 selector: 'app-cart',
 standalone: false,
 templateUrl: './cart.component.html',
 styleUrl: './cart.component.css',
 changeDetection: ChangeDetectionStrategy.OnPush,
 preserveWhitespaces: true,
})
export class CartComponent extends TemplatePage {
 readonly cart = inject(CartService);
 readonly delivery = inject(CartDeliveryEstimateService);
 protected override readonly pageTitle = 'Cart';
 private readonly cartPanels = viewChildren<ElementRef<HTMLElement>>('cartStickyPanel');

 constructor() {
  super();
  afterRenderEffect(onCleanup => {
   const panels = this.cartPanels().map(panel => panel.nativeElement);
   for (const panel of panels) this.updatePanelHeight(panel);
   if (typeof ResizeObserver === 'undefined') return;
   const observer = new ResizeObserver(entries => {
    for (const entry of entries) this.updatePanelHeight(entry.target as HTMLElement);
   });
   for (const panel of panels) observer.observe(panel);
   onCleanup(() => observer.disconnect());
  });
 }

 /** Adjusts the sticky offset as cart contents, coupons or addresses change the panel height. */
 private updatePanelHeight(panel: HTMLElement): void {
  panel.style.setProperty('--cart-panel-height', `${panel.getBoundingClientRect().height}px`);
 }
}
