import { ComparisonItem, ComparisonRow } from '../../shared/models/product-comparison';
import { StorefrontProduct } from '../../shared/models/storefront-product';
import { stockWarning } from '../../shared/models/stock-warning';

/** Builds comparable rows from saved catalogue fields, leaving unknown values explicitly blank. */
export function comparisonRows(items: ComparisonItem[], showWarnings = false): ComparisonRow[] {
  const fields: [string, string, (product: StorefrontProduct) => string][] = [
    ['sku', 'SKU', product => product.code],
    ['stock', 'Availability', product => stockWarning(product.stockCount, showWarnings)?.label ?? ''],
    ['category', 'Category', product => product.categories.map(category => category.name).join(', ')],
    ['colour', 'Colour', product => product.colour ?? ''],
    ['size', 'Size', product => product.size ?? ''],
    ['unit', 'Unit', product => product.unit ?? ''],
    ['returns', 'Returns', product => product.isReturnEligible && product.returnDays ? product.returnDays + ' days' : 'Returns not available'],
    ['description', 'Description', product => product.shortDescription ?? ''],
  ];
  return [...fields.map(([key,title,read]) => row(items,key,title,read)), ...attributeRows(items), ...dimensionRows(items)]
    .filter(item => item.values.some(value => value !== '—'));
}
/** Keeps the same column positions even when a selected product becomes unavailable. */
function row(items: ComparisonItem[], key: string, title: string, read: (product: StorefrontProduct) => string): ComparisonRow {
  return { key, title, values: items.map(item => item.product ? read(item.product).trim() || '—' : '—') };
}
/** Matches custom attributes by their stable identifier rather than their translated display name. */
function attributeRows(items: ComparisonItem[]): ComparisonRow[] {
  const attributes = items.flatMap(item => item.product?.customAttributes ?? []);
  const unique = [...new Map(attributes.map(attribute => [attribute.attributeId, attribute])).values()];
  return unique.map(attribute => row(items, 'attribute-' + attribute.attributeId, attribute.name,
    product => product.customAttributes?.find(value => value.attributeId === attribute.attributeId)?.value ?? ''));
}
/** Includes each stored dimension type and its actual measurement unit. */
function dimensionRows(items: ComparisonItem[]): ComparisonRow[] {
  const types = [...new Set(items.flatMap(item => (item.product?.dimensions ?? []).map(dimension => dimension.dimensionType)))];
  return types.map(type => row(items, 'dimension-' + type, type,
    product => (product.dimensions ?? []).filter(dimension => dimension.dimensionType === type)
      .map(dimension => dimension.measurementValue + ' ' + dimension.dimensionUnit).join(', ')));
}
/** Reports differences only when at least two displayed values can be compared. */
export function differentValues(values: unknown[]): boolean { return values.length > 1 && new Set(values).size > 1; }
