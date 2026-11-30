import { Component, ChangeDetectionStrategy, computed, inject, input, signal } from '@angular/core';
import { StorefrontProduct } from '../models/storefront-product';
import { ProductQuickViewService } from '../services/product-quick-view.service';

/** Uses live product data with the template's portrait card and thumbnail layout. */
@Component({selector:'app-homepage-recommended-card',standalone:false,templateUrl:'./homepage-recommended-card.component.html',
 styleUrl:'./homepage-recommended-card.component.css',changeDetection:ChangeDetectionStrategy.OnPush})
export class HomepageRecommendedCardComponent {
 readonly product=input.required<StorefrontProduct>();
 /** Hides template-only arrival and rating examples in data-driven merchandising sections. */
 readonly showSampleContent=input(true);
 readonly quickView=inject(ProductQuickViewService);
 readonly selected=signal(0);
 /** Calculates the displayed saving from available prices; sample decoration never changes checkout pricing. */
 readonly discount=computed(()=>{
  const item=this.product();
  const original=item.price??0;
  const current=item.currentPrice??original;
  return original>0&&current<original?Math.round((original-current)/original*100):0;
 });
 private readonly fallback='assets/images/product-img/fashion/product-new-01-a-1.webp';
 private readonly failedImages=signal<ReadonlySet<string>>(new Set());
 readonly images=computed(()=>this.product().files.filter(file=>file.contentType.startsWith('image/')&&!this.failedImages().has(file.url)));
 readonly image=computed(()=>this.images()[this.selected()]?.url||this.images()[0]?.url||(this.showSampleContent()?this.fallback:null));
 /** Cycles real product images without navigating the linked card. */
 changeImage(delta:number,event:Event):void {
  event.preventDefault();event.stopPropagation();
  const count=this.images().length;if(count)this.selected.set((this.selected()+delta+count)%count);
 }
 /** Selects a thumbnail while retaining the current product card. */
 selectImage(index:number,event:Event):void {event.preventDefault();event.stopPropagation();this.selected.set(index);}
 /** Falls back to the template placeholder if a stored public image is unavailable. */
 imageFailed(event:Event):void {
  const image=event.target as HTMLImageElement;
  if(!this.showSampleContent()){this.excludeImage(image);return;}
  if(image.getAttribute('src')!==this.fallback)image.src=this.fallback;
 }
 /** Keeps real-product sections free of unrelated fallback photos when an uploaded URL fails. */
 private excludeImage(image:HTMLImageElement):void {this.failedImages.update(previous=>new Set([...previous,image.getAttribute('src')??'']));}
}
