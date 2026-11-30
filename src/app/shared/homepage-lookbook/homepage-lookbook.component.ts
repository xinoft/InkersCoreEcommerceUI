import { Component, ChangeDetectionStrategy, input, signal } from '@angular/core';
import { HomepageLookbook, HomepageLookbookPoint } from '../services/homepage.service';
/** Keeps product hotspots attached to the displayed image and focuses their corresponding live cards. */
@Component({selector:'app-homepage-lookbook',standalone:false,templateUrl:'./homepage-lookbook.component.html',styleUrl:'./homepage-lookbook.component.css',changeDetection:ChangeDetectionStrategy.OnPush})
export class HomepageLookbookComponent {
 readonly configuration=input.required<HomepageLookbook>();
 readonly selected=signal('');
 readonly imageFailed=signal(false);
 /** Selects a marker and reveals its product without navigating away from the lookbook. */
 choose(point:HomepageLookbookPoint,track:HTMLElement):void {
  this.selected.set(point.id);const card=track.querySelector<HTMLElement>('[data-lookbook-product="'+point.productId+'"]');
  card?.scrollIntoView({block:'nearest',inline:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  card?.focus({preventScroll:true});
 }
 /** Provides a useful accessible marker label from current public product data. */
 productName(id:number):string {return this.configuration().products.find(product=>product.id===id)?.name??'View product';}
 /** Highlights the selected marker's matching product, including shared products across markers. */
 activeProduct(id:number):boolean {return this.configuration().points.some(point=>point.id===this.selected()&&point.productId===id);}
 /** Moves one visible set of products while respecting reduced-motion preferences. */
 move(track:HTMLElement,direction:number):void {track.scrollBy({left:direction*track.clientWidth,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});}
}
