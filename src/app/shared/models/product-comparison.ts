import { StorefrontProduct } from './storefront-product';

/** A failed read remains removable without presenting stale product data as current. */
export interface ComparisonItem {
  id: number;
  product: StorefrontProduct | null;
  error: 'unavailable' | 'failed' | null;
  rating: { enabled: boolean; count: number; average: number } | null;
}
export interface ComparisonState { loading: boolean; items: ComparisonItem[]; }
export interface ComparisonRow { key: string; title: string; values: string[]; }

/** Restores identifiers only: product prices and descriptions always come from fresh public reads. */
export function comparisonIds(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter(id => Number.isSafeInteger(id) && id > 0))].slice(0, 4);
}
