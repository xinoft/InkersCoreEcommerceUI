import { StorefrontProduct } from './storefront-product';

/** Calculates display bounds from the live cart product; the API revalidates every write. */
export function minimumQuantity(product: StorefrontProduct): number { return product.minimumOrderQuantity ?? 1; }

/** Accounts for optional per-order and cumulative customer limits. */
export function maximumQuantity(product: StorefrontProduct): number {
  const remaining = product.maximumCustomerQuantity == null ? 999999 : product.maximumCustomerQuantity - (product.previouslyPurchasedQuantity ?? 0);
  return Math.max(0, Math.min(product.stockCount, product.maximumOrderQuantity ?? 999999, remaining));
}
