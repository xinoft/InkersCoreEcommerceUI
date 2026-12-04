import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { catchError, forkJoin, map, of, startWith } from 'rxjs';
import { StorefrontProduct } from '../models/storefront-product';
import { EcommerceProductsService } from './ecommerce-products.service';

export const RECENT_PRODUCT_LIMIT = 5;
const storageKey = 'inkers.recently-viewed.v1';

/** Keeps one extra identifier so the current detail page can show five previous products. */
function normalizeIds(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((id): id is number => Number.isSafeInteger(id) && id > 0))]
    .slice(0, RECENT_PRODUCT_LIMIT + 1);
}

/** Remembers browsing history on this browser; product information is always read from the catalogue. */
@Injectable({ providedIn: 'root' })
export class RecentlyViewedService {
  private readonly products = inject(EcommerceProductsService);
  private readonly history = signal(this.restore());
  readonly ids = this.history.asReadonly();

  /** Keeps other open storefront tabs in sync with this browser's saved history. */
  constructor() {
    const sync = (event: StorageEvent) => {
      if (event.key === storageKey || event.key === null) this.history.set(this.restore());
    };
    window.addEventListener('storage', sync);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('storage', sync));
  }

  /** Moves a successfully viewed product to the front without creating duplicates. */
  record(id: number): void {
    if (!Number.isSafeInteger(id) || id <= 0 || this.history()[0] === id) return;
    const ids = normalizeIds([id, ...this.history()]);
    this.history.set(ids);
    try { localStorage.setItem(storageKey, JSON.stringify(ids)); }
    catch { /* Keep the in-memory history if browser storage is blocked. */ }
  }

  /** Loads current catalogue data in viewing order, omitting individually unavailable products. */
  load(ids: readonly number[]) {
    if (!ids.length) return of({ loading: false, items: [] as StorefrontProduct[] });
    return forkJoin(ids.map(id => this.products.get(id).pipe(catchError(() => of(null))))).pipe(
      map(items => ({ loading: false, items: items.filter((item): item is StorefrontProduct => item !== null).slice(0, RECENT_PRODUCT_LIMIT) })),
      startWith({ loading: true, items: [] as StorefrontProduct[] }),
    );
  }

  /** Treats malformed or inaccessible persisted data as an empty history. */
  private restore(): number[] {
    try { return normalizeIds(JSON.parse(localStorage.getItem(storageKey) ?? '[]')); }
    catch { return []; }
  }
}
