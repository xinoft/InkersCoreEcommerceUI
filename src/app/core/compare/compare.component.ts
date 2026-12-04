import { ChangeDetectionStrategy, Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { ProductComparisonService } from '../../shared/services/product-comparison.service';
import { comparisonRows, differentValues } from './comparison-rows';
import { TemplatePage } from '../template-page';
import { StockWarningService } from '../../shared/services/stock-warning.service';

/** Reuses the original template comparison table with current catalogue data and shared purchase controls. */
@Component({ selector: 'app-compare', standalone: false, templateUrl: './compare.component.html',
  styleUrl: './compare.component.css', changeDetection: ChangeDetectionStrategy.OnPush })
export class CompareComponent extends TemplatePage implements OnInit {
  readonly comparison = inject(ProductComparisonService);
  private readonly stockWarnings = inject(StockWarningService);
  readonly differencesOnly = signal(false);
  /** Reserves unused product columns so selected products keep the same quarter-width layout. */
  readonly emptySlots = computed(() => [0, 1, 2, 3].slice(this.comparison.state().items.length));
  readonly rows = computed(() => comparisonRows(this.comparison.state().items, this.stockWarnings.enabled()).filter(row => !this.differencesOnly() || differentValues(row.values)));
  readonly showPrice = computed(() => !this.differencesOnly() || differentValues(this.comparison.state().items.map(item => item.product?.price + ':' + item.product?.currentPrice)));
  readonly showRatings = computed(() => this.comparison.state().items.some(item => item.rating?.enabled) &&
    (!this.differencesOnly() || differentValues(this.comparison.state().items.map(item => JSON.stringify(item.rating)))));
  protected override readonly pageTitle = 'Compare Products';
  /** Navigating to the full table closes the bottom selection panel. */
  ngOnInit(): void { this.comparison.open.set(false); this.refresh(); }
  /** Rechecks the public product values when the comparison tab regains focus. */
  @HostListener('window:focus') refresh(): void { this.comparison.refresh(); }
}
