import { Component, ChangeDetectionStrategy, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { switchMap, concat, of, catchError } from 'rxjs';
import { HomepageWeeklyItem } from '../services/homepage.service';
import { EcommerceProductsService } from '../services/ecommerce-products.service';
import { ProductVariant } from '../models/storefront-product';
import { variantChoices } from '../../core/product-details/variant-selection';
/** Presents the configured product with the original two-image feature layout and shared purchase controls. */
@Component({selector:'app-homepage-weekly-item',standalone:false,templateUrl:'./homepage-weekly-item.component.html',styleUrl:'./homepage-weekly-item.component.css',changeDetection:ChangeDetectionStrategy.OnPush})
export class HomepageWeeklyItemComponent {
 readonly configuration=input.required<HomepageWeeklyItem>();
 private readonly api=inject(EcommerceProductsService);
 private readonly selected=computed(()=>this.configuration().product);
 private readonly loaded=toSignal(toObservable(this.selected).pipe(switchMap(product=>product?concat(of(product),this.api.get(product.id).pipe(catchError(()=>of(product)))):of(null))),{initialValue:null});
 readonly product=computed(()=>this.loaded()?.id===this.selected()?.id?this.loaded():this.selected());
 readonly index=signal(0);
 readonly failed=signal<ReadonlySet<string>>(new Set());
 readonly fallback='assets/images/product-img/fashion/product-new-01-a-1.webp';
 readonly images=computed(()=>(this.product()?.files??[]).filter(file=>file.contentType.startsWith('image/')&&!this.failed().has(file.url)).sort((a,b)=>Number(b.isDefault)-Number(a.isDefault)||a.id-b.id));
 readonly saving=computed(()=>this.discount());
 /** Calculates a real price reduction without inventing an offer for the featured product. */
 private discount():number {
  const item=this.product(),price=item?.price??0,current=item?.currentPrice??price;
  return price>0&&current>=0&&current<price?Math.round((price-current)/price*100):0;
 }
 /** Displays the current and following photo, or one placeholder when no image is available. */
 photos():string[] {
  const images=this.images();if(!images.length)return [this.fallback];
  return images.slice(0,Math.min(2,images.length)).map((_,offset)=>images[(this.index()+offset)%images.length].url);
 }
 /** Moves both gallery panels together while retaining the configured product. */
 move(direction:number):void {const count=this.images().length;if(count)this.index.set((this.index()+direction+count)%count);}
 /** Uses real linked product combinations and routes the choice to its product detail. */
 choices(key:string):ProductVariant[] {const item=this.product();return item?variantChoices(item,item.variants??[],key):[];}
 /** Removes unavailable media and avoids repeatedly retrying the placeholder. */
 imageFailed(event:Event):void {
  const url=(event.target as HTMLImageElement).getAttribute('src');
  if(url&&url!==this.fallback)this.failed.update(current=>new Set([...current,url]));
 }
}
