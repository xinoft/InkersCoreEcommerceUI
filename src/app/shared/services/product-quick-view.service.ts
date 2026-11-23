import { Injectable, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, concat, map, of, switchMap } from 'rxjs';
import { StorefrontProduct } from '../models/storefront-product';
import { EcommerceProductsService } from './ecommerce-products.service';

/** Shares the selected card with the existing modal and cancels obsolete detail requests. */
@Injectable({ providedIn: 'root' })
export class ProductQuickViewService {
  private readonly products = inject(EcommerceProductsService);
  readonly selected = signal<StorefrontProduct | null>(null);
  readonly state = toSignal(toObservable(this.selected).pipe(switchMap(product => product
    ? concat(of({ product, loading: true, error: '' }), this.products.get(product.id).pipe(
      map(detail => ({ product: detail, loading: false, error: '' })),
      catchError(() => of({ product, loading: false, error: 'Unable to refresh details. Showing the selected product.' }))))
    : of({ product: null, loading: false, error: '' }))),
    { initialValue: { product: null, loading: false, error: '' } });

  /** Populates immediately from the card while loading the complete product. */
  open(product: StorefrontProduct): void { this.selected.set(product); }
}
