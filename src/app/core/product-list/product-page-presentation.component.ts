import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { HttpClient } from '@angular/common/http';
import { catchError, of, timeout } from 'rxjs';
import { ECOMMERCE_API_URL } from '../../shared/services/ecommerce-categories.service';

export interface ProductPageItem {
  id:string;imageUrl:string;heading:string|null;description:string|null;buttonText:string|null;
  priceText:string|null;previousPriceText:string|null;url:string;
}
export interface ProductPageConfiguration {
  bannerEnabled:boolean;tilesEnabled:boolean;banner:ProductPageItem|null;tiles:ProductPageItem[];
}

/** Shows independently configured product listing content without template demo data. */
@Component({
  selector:'app-product-page-presentation',standalone:true,changeDetection:ChangeDetectionStrategy.OnPush,
  templateUrl:'./product-page-presentation.component.html',styleUrl:'./product-page-presentation.component.css'
})
export class ProductPagePresentationComponent {
  private readonly http=inject(HttpClient);
  private readonly api=inject(ECOMMERCE_API_URL);
  readonly settings=toSignal(this.http.get<ProductPageConfiguration>(this.api+'/product-page')
    .pipe(timeout(15000),catchError(()=>of(null))),{initialValue:null});
}
