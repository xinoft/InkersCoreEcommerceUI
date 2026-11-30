import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { catchError, forkJoin, map, of, startWith, switchMap } from 'rxjs';
import { ComparisonItem, ComparisonState, comparisonIds } from '../models/product-comparison';
import { StorefrontProduct } from '../models/storefront-product';
import { EcommerceProductsService } from './ecommerce-products.service';
import { ProductReviewsService } from './product-reviews.service';

/** Guest-friendly comparison stores at most four identifiers and refreshes all public catalogue values. */
@Injectable({ providedIn: 'root' })
export class ProductComparisonService {
  private readonly api = inject(EcommerceProductsService);
  private readonly reviews = inject(ProductReviewsService);
  private readonly key = 'inkers.product-comparison.v1';
  private readonly ids = signal(this.restore());
  private readonly revision = signal(0);
  private noticeTimer?: ReturnType<typeof setTimeout>;
  readonly selectedIds = this.ids.asReadonly();
  readonly count = computed(() => this.ids().length);
  readonly open = signal(false);
  readonly notice = signal('');
  readonly storageWarning = signal('');
  private readonly selection = computed(() => ({ ids: this.ids(), revision: this.revision() }));
  readonly state = toSignal(toObservable(this.selection).pipe(switchMap(selection => this.load(selection.ids))),
    { initialValue: { loading: false, items: [] } as ComparisonState });

  /** Synchronizes removals from other tabs and releases browser listeners on application teardown. */
  constructor() {
    const sync = (event: StorageEvent) => this.syncStorage(event);
    window.addEventListener('storage', sync);
    inject(DestroyRef).onDestroy(() => this.dispose(sync));
  }
  /** Handles only this feature's storage changes, including another tab clearing storage. */
  private syncStorage(event: StorageEvent): void { if (event.key === this.key || event.key === null) this.ids.set(this.restore()); }
  /** Releases the application-level listener and outstanding feedback timer. */
  private dispose(sync: (event: StorageEvent) => void): void { window.removeEventListener('storage', sync); clearTimeout(this.noticeTimer); }
  /** Keeps selection checks reactive across cards, details and comparison controls. */
  contains(id: number): boolean { return this.ids().includes(id); }
  /** Deduplicates product additions and reports the template's four-product limit. */
  add(product: StorefrontProduct, showPanel = true): void {
    this.announce(this.addSelection(product.id));
    this.open.set(showPanel && this.count() > 0);
  }
  /** Returns specific feedback without replacing an existing product when the limit is reached. */
  private addSelection(id: number): string {
    if (this.contains(id)) return 'This product is already in your comparison.';
    if (this.count() >= 4) return 'Compare up to 4 products. Remove one to add another.';
    this.save([...this.ids(), id]);
    return 'Added to comparison.';
  }
  /** Removes a single column without altering the remaining order. */
  remove(id: number): void { this.save(this.ids().filter(value => value !== id)); }
  /** Clears persisted selection as well as the visible bottom panel. */
  clear(): void { this.save([]); this.open.set(false); this.announce('Comparison cleared.'); }
  /** Reuses an in-progress read when opening the table or returning focus instead of aborting and restarting it. */
  refresh(): void {
    if (this.state().loading) return;
    this.revision.update(value => value + 1);
  }
  /** Announces actions in the existing template toaster. */
  private announce(message: string): void {
    clearTimeout(this.noticeTimer); this.notice.set(message);
    this.noticeTimer = setTimeout(() => this.notice.set(''), 4000);
  }
  /** Degrades to an in-memory selection if browser storage is unavailable. */
  private save(ids: number[]): void {
    this.ids.set(comparisonIds(ids));
    try { localStorage.setItem(this.key, JSON.stringify(this.ids())); }
    catch { this.storageWarning.set('Your browser cannot save this comparison across refreshes.'); }
  }
  /** Ignores malformed, duplicate and excessive stored identifiers. */
  private restore(): number[] {
    try { return comparisonIds(JSON.parse(localStorage.getItem(this.key) ?? '[]')); }
    catch { return []; }
  }
  /** Cancels an older selection's reads when a product is removed or replaced. */
  private load(ids: readonly number[]) {
    if (!ids.length) return of<ComparisonState>({ loading: false, items: [] });
    return forkJoin(ids.map(id => this.read(id))).pipe(map(items => ({ loading: false, items })),
      startWith<ComparisonState>({ loading: true, items: [] }));
  }
  /** Handles individual failures independently so one missing product cannot hide the other columns. */
  private read(id: number) {
    return this.api.get(id).pipe(switchMap(product => this.readRating(product)),
      catchError((error: HttpErrorResponse) => of<ComparisonItem>({ id, product: null, rating: null,
        error: error.status === 404 || error.status === 410 ? 'unavailable' : 'failed' })));
  }
  /** Retains only the public rating aggregate and honours the review feature switch. */
  private readRating(product: StorefrontProduct) {
    return this.reviews.read(product.id, 1).pipe(
      map(page => ({ id: product.id, product, error: null, rating: { enabled: page.isEnabled, count: page.totalCount, average: page.averageRating } }) as ComparisonItem),
      catchError(() => of<ComparisonItem>({ id: product.id, product, error: null, rating: null })));
  }
}
