import { ProductQuickViewService } from '../services/product-quick-view.service';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { StorefrontProduct } from '../models/storefront-product';

/** Displays live catalogue fields and only product-enabled delivery and return benefits. */
@Component({selector:'app-product-card',standalone:false,templateUrl:'./product-card.component.html',
 styleUrl:'./product-card.component.css',changeDetection:ChangeDetectionStrategy.OnPush})
export class ProductCardComponent {
 readonly quickView=inject(ProductQuickViewService);
 readonly item=input.required<StorefrontProduct>();
 private readonly failedImages=signal<ReadonlySet<string>>(new Set());
 private readonly images=computed(()=>this.item().files.filter(file=>file.contentType.startsWith('image/')&&!this.failedImages().has(file.url)));
 private readonly fallback='assets/images/product-img/electronics/electronics-bg-trans-10-a-1.webp';
 readonly image=computed(()=>this.images()[0]?.url||this.fallback);
 readonly hoverImage=computed(()=>this.images()[1]?.url||this.image());
 /** Excludes failed uploads so the next available product photo can be used. */
 imageFailed(event:Event):void {
  const url=(event.target as HTMLImageElement).getAttribute('src');
  if(url&&url!==this.fallback)this.failedImages.update(current=>new Set([...current,url]));
 }
}
