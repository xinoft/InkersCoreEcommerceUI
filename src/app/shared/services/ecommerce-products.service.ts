import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { timeout } from 'rxjs';
import { ECOMMERCE_API_URL } from './ecommerce-categories.service';
import { StorefrontProduct, StorefrontProductList, StorefrontProductUpsells, StorefrontSimilarProducts } from '../models/storefront-product';

export const DEFAULT_CATALOG_PAGE_SIZE = 20;
export const CATALOG_PAGE_SIZES: readonly number[] = [DEFAULT_CATALOG_PAGE_SIZE, 30];

/** Public query options shared by catalog navigation and the API adapter. */
export interface CatalogSelection {
  search?:string|null;
  minPrice?:string|null;
  maxPrice?:string|null;
  priceRanges?:string|null;
  tags?:string|null;
  sort?:string|null;
}

/** Repository API adapter for read-only storefront products and merchandising choices. */
@Injectable({ providedIn: 'root' })
export class EcommerceProductsService {
  /** Reads up to two random configured cross-selling products for a bundle. */
  crossSells(productId: number) { return this.http.get<StorefrontProduct[]>(this.api + '/products/' + productId + '/cross-sells').pipe(timeout(15000)); }
  /** Reads a fresh server-sampled selection of up to four configured upselling products. */
  upsells(productId: number) { return this.http.get<StorefrontProductUpsells>(this.api + '/products/' + productId + '/upsells').pipe(timeout(15000)); }
  /** Fetches four random same-category products and their snapshot viewer counts. */
  similar(productId: number) { return this.http.get<StorefrontSimilarProducts>(this.api + '/products/' + productId + '/similar').pipe(timeout(15000)); }
  /** Samples up to eight public products from the categories of the current cart items. */
  cartRecommendations(productIds: readonly number[]) {
    const params = new HttpParams({ fromObject: { productIds } });
    return this.http.get<StorefrontSimilarProducts>(this.api + '/products/cart-recommendations', { params }).pipe(timeout(15000));
  }
  /** Reads at most twelve actual products purchased together with the source. */
  frequentlyBoughtTogether(productId: number) { return this.http.get<StorefrontProduct[]>(this.api + '/products/' + productId + '/frequently-bought-together').pipe(timeout(15000)); }
  /** Loads public merchandising labels and icons from the product master. */
  tags() { return this.http.get<{id:number;name:string;icon:string}[]>(this.api + "/product-tags").pipe(timeout(15000)); }
  private readonly http = inject(HttpClient);
  private readonly api = inject(ECOMMERCE_API_URL);
  /** Reads one active public product with its current media and pricing. */
  get(productId: number) { return this.http.get<StorefrontProduct>(this.api + '/products/' + productId).pipe(timeout(15000)); }
  /** Requests one server-filtered, ordered page without deriving counts in the browser. */
  list(categoryId: number | null, page = 1, pageSize = DEFAULT_CATALOG_PAGE_SIZE, colours: string | null = null, price: CatalogSelection = {}) {
    const params = this.catalogParams(categoryId, page, pageSize, colours, price);
    return this.http.get<StorefrontProductList>(this.api + '/products', { params }).pipe(timeout(15000));
  }

  /** Builds the catalogue query from paging, categories and optional filters. */
  private catalogParams(categoryId: number | null, page: number, pageSize: number, colours: string | null, price: CatalogSelection) {
    let params = this.addSelection(new HttpParams().set('page', page).set('pageSize', pageSize), price);
    if (colours) params = params.set('colours', colours);
    if (categoryId !== null) params = params.set('categoryId', categoryId);
    return params;
  }

  /** Adds only supplied optional catalogue filters to the query. */
  private addSelection(params: HttpParams, price: CatalogSelection): HttpParams {
    for (const [key, value] of Object.entries(price)) if (value) params = params.set(key, value);
    return params;
  }
}
