import { Injectable, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, concat, map, of, switchMap, tap } from 'rxjs';
import { StorefrontProduct } from '../models/storefront-product';
import { EcommerceProductsService } from './ecommerce-products.service';
import { RecentlyViewedService } from './recently-viewed.service';
import { ProductActivity, ProductActivityService } from './product-activity.service';

interface QuickViewState {
  product: StorefrontProduct | null;
  loading: boolean;
  error: string;
  activity: ProductActivity | null;
}

/** Shares the selected card with the existing modal and cancels obsolete detail requests. */
@Injectable({ providedIn: 'root' })
export class ProductQuickViewService {
  private readonly products = inject(EcommerceProductsService);
  private readonly recentlyViewed = inject(RecentlyViewedService);
  private readonly activityApi = inject(ProductActivityService);
  readonly selected = signal<StorefrontProduct | null>(null);
  readonly state = toSignal(toObservable(this.selected).pipe(switchMap(product => product
    ? this.load(product) : of<QuickViewState>({ product: null, loading: false, error: '', activity: null }))),
    { initialValue: { product: null, loading: false, error: '', activity: null } as QuickViewState });

  /** Loads actual details and cancels any previous product's activity request. */
  private load(product: StorefrontProduct) {
    const initial: QuickViewState = { product, loading: true, error: '', activity: null };
    return concat(of(initial), this.products.get(product.id).pipe(
      tap(detail => this.recentlyViewed.record(detail.id)),
      switchMap(detail => this.recordActivity(detail)),
      catchError(() => of<QuickViewState>({ product, loading: false, error: 'Unable to refresh details. Showing the selected product.', activity: null }))));
  }

  /** Records a successful quick view and displays details immediately while activity loads separately. */
  private recordActivity(product: StorefrontProduct) {
    const detail: QuickViewState = { product, loading: false, error: '', activity: null };
    return concat(of(detail), this.activityApi.open(product.id).pipe(map(activity => ({ ...detail, activity }))));
  }

  /** Populates immediately from the card while loading the complete product. */
  open(product: StorefrontProduct): void { this.selected.set({ ...product }); }
}
