export interface StockWarning { label: string; severity: 'low' | 'critical' | 'unavailable'; }

/** The display rule never changes purchase availability or reveals quantities above the warning threshold. */
export function stockWarning(stockCount: number, enabled: boolean): StockWarning | null {
  if (!Number.isFinite(stockCount)) return null;
  if (stockCount <= 0) return { label: 'Out of stock', severity: 'unavailable' };
  if (!enabled || stockCount > 10) return null;
  return { label: `${stockCount} ${stockCount === 1 ? 'stock' : 'stocks'} left`, severity: stockCount < 5 ? 'critical' : 'low' };
}
