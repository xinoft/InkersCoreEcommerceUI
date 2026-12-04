import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { stockWarning } from '../models/stock-warning';
import { StockWarningService } from '../services/stock-warning.service';

/** Shows the same warning consistently wherever a live product is displayed. */
@Component({ selector: 'app-stock-warning', standalone: true, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if(warning(); as value){<span class="stock-warning-badge" [class.low]="value.severity==='low'" [class.critical]="value.severity==='critical'" [class.unavailable]="value.severity==='unavailable'">{{value.label}}</span>}`,
  styles: [':host{display:inline-flex;min-width:0;vertical-align:middle}:host:empty{display:none}.stock-warning-badge{display:inline-flex;align-items:center;border:1px solid;border-radius:999px;padding:3px 9px;font-size:12px;line-height:1.3;font-weight:600;white-space:nowrap}.low{color:#8a5a00;border-color:#e2ad26;background:#fff7d5}.critical{color:#a92222;border-color:#d85050;background:#fff0f0}.unavailable{color:var(--color-primary,#425de0);border-color:currentColor;background:transparent}'] })
export class StockWarningComponent {
  readonly stockCount = input.required<number>();
  private readonly settings = inject(StockWarningService);
  readonly warning = computed(() => stockWarning(this.stockCount(), this.settings.enabled()));
}
