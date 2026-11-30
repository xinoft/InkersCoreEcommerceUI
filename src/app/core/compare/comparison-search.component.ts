import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, distinctUntilChanged, map, of, startWith, switchMap, timer } from 'rxjs';
import { EcommerceProductsService } from '../../shared/services/ecommerce-products.service';
import { ProductComparisonService } from '../../shared/services/product-comparison.service';

/** Uses the supplied search field styling with cancellable, server-filtered catalogue results. */
@Component({ selector: 'app-comparison-search', standalone: true, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="rbt-input-field-grp comparison-search"><label for="comparison-search">Search and Select Product</label><input id="comparison-search" class="rbt-input-field" type="search" maxlength="100" autocomplete="off" placeholder="Search products to compare" [value]="query()" (input)="query.set($any($event.target).value)" (keydown.escape)="query.set('')" aria-controls="comparison-search-results">@if(query().trim()){<div id="comparison-search-results" class="comparison-results" aria-label="Product search results">@if(results().loading){<p role="status">Searching products…</p>}@if(results().error){<p role="alert">{{results().error}}</p>}@for(product of results().items;track product.id){<button type="button" [disabled]="comparison.contains(product.id) || comparison.count() >= 4" (click)="comparison.add(product,false);query.set('')">{{product.name}} @if(comparison.contains(product.id)){<small>Already selected</small>}</button>}@if(!results().loading && !results().error && !results().items.length){<p>No products found.</p>}</div>}</div>`,
  styles: [':host{display:block;width:min(100%,520px)}.comparison-search{position:relative;margin:0!important;padding:0!important}label{display:block;margin-bottom:6px}input{height:44px!important;padding:0 14px!important}.comparison-results{position:absolute;top:100%;left:0;right:0;z-index:10;background:white;border:1px solid #ddd;border-radius:8px;box-shadow:0 8px 20px #0002;max-height:300px;overflow:auto;scrollbar-width:thin}.comparison-results button{display:block;width:100%;text-align:left;background:none;border:0;border-bottom:1px solid #eee;padding:12px 16px;font-size:14px;line-height:1.4}.comparison-results button:hover,.comparison-results button:focus-visible{background:#eef2ff}.comparison-results button:disabled{opacity:.55}.comparison-results p{padding:12px 16px;font-size:14px;margin:0}small{display:block}'] })
export class ComparisonSearchComponent {
  readonly comparison = inject(ProductComparisonService);
  private readonly api = inject(EcommerceProductsService);
  readonly query = signal('');
  readonly results = toSignal(toObservable(this.query).pipe(map(value => value.trim()), distinctUntilChanged(),
    switchMap(query => query ? timer(300).pipe(switchMap(() => this.search(query)), startWith({ items: [], loading: true, error: '' })) : of({ items: [], loading: false, error: '' }))), { initialValue: { items: [], loading: false, error: '' } });
  /** SwitchMap discards older requests rather than blinking or replacing the search input while typing. */
  private search(query: string) {
    return this.api.list(null, 1, 8, null, { search: query }).pipe(map(page => ({ items: page.items, loading: false, error: '' })),
      catchError(() => of({ items: [], loading: false, error: 'Could not search products. Please try again.' })),
      startWith({ items: [], loading: true, error: '' }));
  }
}
