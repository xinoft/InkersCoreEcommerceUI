import { StorefrontProduct } from '../../shared/models/storefront-product';

/** A public specification with optional measurement unit and colour preview. */
export interface ProductSpecification {
  id: string;
  label: string;
  value: string | number;
  unit?: string;
  swatch?: string;
}

/** Returns only the selected product's saved specifications in display order. */
export function productSpecifications(product: StorefrontProduct | null): ProductSpecification[] {
  if (!product) return [];
  return [...basicSpecifications(product), ...customSpecifications(product), ...measurements(product)];
}

/** Builds rows for optional colour, size and selling unit. */
function basicSpecifications(product: StorefrontProduct): ProductSpecification[] {
  const rows: ProductSpecification[] = [];
  if (product.colour?.trim()) rows.push({ id: 'colour', label: 'Colour', value: product.colour, swatch: product.colour });
  if (product.size?.trim()) rows.push({ id: 'size', label: 'Size', value: product.size });
  if (product.unit?.trim()) rows.push({ id: 'unit', label: 'Unit', value: product.unit });
  return rows;
}

/** Uses actual assigned custom attributes, not options available only on linked products. */
function customSpecifications(product: StorefrontProduct): ProductSpecification[] {
  return (product.customAttributes ?? []).filter(attribute => attribute.name?.trim() && attribute.value?.trim())
    .map(attribute => ({ id: `attribute-${attribute.attributeId}`, label: attribute.name, value: attribute.value }));
}

/** Includes complete positive dimensions and weight with their saved measurement units. */
function measurements(product: StorefrontProduct): ProductSpecification[] {
  const rows = (product.dimensions ?? [])
    .filter(row => row.dimensionType?.trim() && row.dimensionUnit?.trim() && validMeasurement(row.measurementValue))
    .map(row => ({ id: `dimension-${row.dimensionType}`, label: capitalize(row.dimensionType), value: row.measurementValue, unit: row.dimensionUnit }));
  if (validMeasurement(product.weight) && product.weightUnit?.trim()) {
    rows.push({ id: 'weight', label: 'Weight', value: product.weight, unit: product.weightUnit });
  }
  return rows;
}

/** Rejects missing, non-finite and nonpositive measurements. */
function validMeasurement(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

/** Formats the saved dimension type without altering custom attribute names. */
function capitalize(label: string): string {
  return label.charAt(0).toUpperCase() + label.slice(1);
}
