import { comparisonRows, differentValues } from './comparison-rows';
import { comparisonIds, ComparisonItem } from '../../shared/models/product-comparison';
import { StorefrontProduct } from '../../shared/models/storefront-product';

describe('Comparison data', () => {
  const product = (id: number, attributes: StorefrontProduct['customAttributes']): StorefrontProduct => ({ id, name: 'Product ' + id, code: 'SKU-' + id, slug: '', categories: [], files: [], stockCount: 5, shortDescription: null, fullDescription: null, createdTime: '', lastUpdatedTime: '', customAttributes: attributes });
  const item = (value: StorefrontProduct | null, id = 9): ComparisonItem => ({ id: value?.id ?? id, product: value, rating: null, error: value ? null : 'unavailable' });

  it('matches stable attribute IDs, keeps unavailable columns and shows missing values', () => {
    const rows = comparisonRows([item(product(1, [{ attributeId: 8, name: 'Fabric', valueId: 1, value: 'Cotton' }])), item(null), item(product(2, [{ attributeId: 9, name: 'Pattern', valueId: 2, value: 'Checked' }]))]);
    expect(rows.find(row => row.key === 'attribute-8')?.values).toEqual(['Cotton', '—', '—']);
    expect(rows.find(row => row.key === 'attribute-9')?.values).toEqual(['—', '—', 'Checked']);
    expect(rows.some(row => row.key === 'size')).toBe(false);
  });

  it('bounds untrusted persisted values and removes duplicates without coercing strings', () => {
    expect(comparisonIds([1, 1, 0, -2, '3', 2, 3, 4, 5])).toEqual([1, 2, 3, 4]);
    expect(comparisonIds({ id: 1 })).toEqual([]);
    expect(comparisonIds([Number.MAX_SAFE_INTEGER + 1])).toEqual([]);
  });

  it('does not call a single column or equal values a difference', () => {
    expect(differentValues(['Cotton'])).toBe(false);
    expect(differentValues(['Cotton', 'Cotton'])).toBe(false);
    expect(differentValues(['Cotton', '—'])).toBe(true);
  });
});
