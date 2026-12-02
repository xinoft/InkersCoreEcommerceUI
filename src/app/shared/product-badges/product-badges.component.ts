import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { StorefrontProduct } from '../models/storefront-product';

/** Displays only the image badges explicitly assigned in product attributes. */
@Component({selector:'app-product-badges',standalone:true,changeDetection:ChangeDetectionStrategy.OnPush,
  template:`@if(badges().length){<div class="rbt-badge-wrapper rbt-content-top-left assigned-product-badges">
    @for(tag of badges();track tag.id){<div class="rbt-product-badge border-rounded" [class.rbt-product-badge-bg-green]="tag.id===4" [class.rbt-product-badge-bg-secondary-gradient]="tag.id===2">{{tag.name}}</div>}
  </div>}`,styles:[`:host{display:contents}.assigned-product-badges{position:absolute;top:16px;left:16px;display:flex;flex-direction:column;align-items:flex-start;gap:8px;pointer-events:none;z-index:2}@media(max-width:767px){.assigned-product-badges{top:8px;left:8px;gap:4px}}`]})
export class ProductBadgesComponent {
  readonly product=input.required<Pick<StorefrontProduct,'tags'>>();
  // IDs are the existing stable New (4) and Best Sellers (2) product-tag masters.
  readonly badges=computed(()=> (this.product().tags??[]).filter(tag=>tag.id===4||tag.id===2));
}
