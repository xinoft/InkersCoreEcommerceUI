import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { timeout } from 'rxjs';
import { ECOMMERCE_API_URL } from './ecommerce-categories.service';
import { StorefrontProduct, StorefrontProductList } from '../models/storefront-product';

/** Public query options shared by catalog navigation and the API adapter. */
export interface CatalogSelection {
  minPrice?:string|null;
  maxPrice?:string|null;
  priceRanges?:string|null;
  tags?:string|null;
  sort?:string|null;
}

/** Repository API adapter for read-only storefront products and merchandising choices. */
@Injectable({ providedIn: 'root' })
export class EcommerceProductsService {
  /** Loads public merchandising labels and icons from the product master. */
  tags() { return this.http.get<{id:number;name:string;icon:string}[]>(this.api + "/product-tags").pipe(timeout(15000)); }
  private readonly http = inject(HttpClient);
  private readonly api = inject(ECOMMERCE_API_URL);
  /** Reads one active public product with its current media and pricing. */
  get(productId: number) { return this.http.get<StorefrontProduct>(this.api + '/products/' + productId).pipe(timeout(15000)); }
  /** Requests one server-filtered, ordered page without deriving counts in the browser. */
  list(categoryId: number | null, page = 1, pageSize = 3, colours: string | null = null, price: CatalogSelection = {}) {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    for (const [key,value] of Object.entries(price)) if (value) params = params.set(key,value);
    if (colours) params = params.set('colours', colours);
    if (categoryId !== null) params = params.set('categoryId', categoryId);
    return this.http.get<StorefrontProductList>(this.api + '/products', { params }).pipe(timeout(15000));
  }
}
