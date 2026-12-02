import { expect, Page, test } from '@playwright/test';
import { mockCart } from './mock-cart';

const key = 'inkers.product-comparison.v1';
const product = (id: number) => ({ id, name: 'Comparison product ' + id, code: 'SKU-' + id, slug: 'product-' + id,
  price: 100, currentPrice: id * 10, stockCount: id === 3 ? 0 : 5, colour: id === 1 ? 'Red' : 'Blue', size: 'M', unit: 'Piece',
  isReturnEligible: true, returnDays: 7, shortDescription: 'Product description ' + id, fullDescription: '', createdTime: '', lastUpdatedTime: '',
  categories: [{ id: 1, name: 'Category', uniqueKey: 'category' }],
  customAttributes: [{ attributeId: 8, name: 'Fabric', valueId: id, value: id === 1 ? 'Cotton' : 'Silk' }],
  dimensions: [{ dimensionType: 'Length', measurementValue: id * 2, dimensionUnit: 'cm' }],
  files: [{ id, contentType: 'image/svg+xml', isDefault: true, url: '/comparison-' + id + '.svg' }] });
const products = [1, 2, 3, 4, 5].map(product);

async function setup(page: Page, ids?: unknown[], options: { reviewsDisabled?: boolean; unavailable?: number; failed?: number } = {}) {
  await mockCart(page, products);
  await page.route('**/api/ecommerce/categories', r => r.fulfill({ json: [] }));
  await page.route('**/api/ecommerce/auth/me', r => r.fulfill({ status: 401 }));
  await page.route('**/api/ecommerce/products?*', route => {
    const term = new URL(route.request().url()).searchParams.get('search')?.toLowerCase() ?? '';
    const items = products.filter(item => item.name.toLowerCase().includes(term) || item.code.toLowerCase().includes(term));
    return route.fulfill({ json: { items, totalCount: items.length, page: 1, pageSize: 8 } });
  });
  await page.route('**/api/ecommerce/products/*', route => {
    const id = Number(new URL(route.request().url()).pathname.split('/').pop());
    if (id === options.unavailable) return route.fulfill({ status: 404 });
    if (id === options.failed) return route.fulfill({ status: 503 });
    return route.fulfill({ json: product(id) });
  });
  await page.route('**/api/ecommerce/products/*/reviews*', r => r.fulfill({ json: { isEnabled: !options.reviewsDisabled, totalCount: 2, averageRating: 4.5, items: [], canReview: false, ownReview: null } }));
  await page.route('**/api/ecommerce/products/*/activity', r => r.fulfill({ json: { showSales: false, showViewers: false } }));
  await page.route('**/api/ecommerce/products/*/upsells', r => r.fulfill({ json: { reviewsEnabled: false, items: [] } }));
  await page.route('**/api/ecommerce/products/*/cross-sells', r => r.fulfill({ json: [] }));
  await page.route('**/comparison-*.svg', r => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="#d9c9b1"/></svg>' }));
  await page.goto('/compare');
  if (ids !== undefined) { await page.evaluate(([storageKey, values]) => localStorage.setItem(storageKey as string, JSON.stringify(values)), [key, ids]); await page.reload(); }
  return page.getByRole('region', { name: 'Product comparison table', exact: true });
}

for (const mobile of [false, true]) {
  test('template table shows actual values, differences and shared cart: ' + (mobile ? 'mobile' : 'desktop'), async ({ page }) => {
    if (mobile) await page.setViewportSize({ width: 390, height: 844 });
    const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
    const table = await setup(page, [1, 2, 3]);
    await expect(table.locator('[data-comparison-product]')).toHaveCount(3);
    await expect(table.getByRole('row', { name: /^Price/ })).toContainText('₹10.00');
    await expect(table.getByRole('row', { name: /^Fabric/ })).toContainText('Cotton');
    await expect(table.getByRole('row', { name: /^Length/ })).toContainText('4 cm');
    await expect(table.getByRole('row', { name: /^Availability/ })).toContainText('Out of stock');
    await expect(table.locator('[data-comparison-product="3"]').getByRole('button', { name: 'Out of stock', exact: true })).toBeDisabled();
    await page.getByRole('checkbox', { name: 'Show differences only' }).check();
    await expect(table.getByRole('row', { name: /^Size M/ })).toHaveCount(0);
    await expect(table.getByRole('row', { name: /^Fabric/ })).toHaveCount(1);
    await page.getByRole('checkbox', { name: 'Show differences only' }).uncheck();
    await table.locator('[data-comparison-product="1"]').getByRole('button', { name: 'Add To Cart', exact: true }).click();
    const cart = page.locator('.rbt-cart-side-menu'); await expect(cart).toHaveClass(/side-menu-active/);
    await expect(cart).toContainText('Comparison product 1'); await cart.locator('.minicart-close-button').click();
    await table.evaluate(element => element.scrollLeft = 0);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.screenshot({ path: 'test-results/product-comparison-' + (mobile ? 'mobile' : 'desktop') + '.png', fullPage: true, animations: 'disabled' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy();
    await table.getByRole('link', { name: 'View Comparison product 1', exact: true }).click();
    await expect(page).toHaveURL(/productId=1/); expect(errors).toEqual([]);
  });
}

test('details adds a persistent selection, deduplicates it and enforces four products', async ({ page }) => {
  await setup(page);
  for (const id of [1, 2, 3, 4, 5]) {
    await page.goto('/product-details?productId=' + id);
    await page.locator('.rbt-single-product-content.ptb--0').getByRole('button', { name: 'Compare Product', exact: true }).click();
    const tray = page.getByRole('region', { name: 'Comparison selection', exact: true }); await expect(tray).toBeVisible();
    await page.getByRole('button', { name: 'Close comparison selection' }).click();
  }
  expect(await page.evaluate(storageKey => JSON.parse(localStorage.getItem(storageKey)!), key)).toEqual([1, 2, 3, 4]);
  await expect(page.getByRole('status').filter({ hasText: 'Compare up to 4 products' })).toBeVisible();
  await page.goto('/product-details?productId=1');
  await page.locator('.rbt-single-product-content.ptb--0').getByRole('button', { name: 'Added to comparison', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'already in your comparison' })).toBeVisible();
  await page.getByRole('link', { name: 'Compare Now (4)', exact: true }).click();
  await expect(page).toHaveURL(/\/compare$/);
  await expect(page.locator('[data-comparison-product]')).toHaveCount(4);
  await page.getByRole('button', { name: 'Remove Comparison product 2 from comparison', exact: true }).click();
  await expect(page.locator('[data-comparison-product]')).toHaveCount(3);
  await page.reload(); await expect(page.locator('[data-comparison-product]')).toHaveCount(3);
  await page.getByRole('button', { name: 'Clear All', exact: true }).click();
  await expect(page.getByText('Your comparison is empty', { exact: true })).toBeVisible();
});

test('search selects matching products and uses server name or SKU filtering', async ({ page }) => {
  await setup(page);
  const search = page.getByRole('searchbox', { name: 'Search and Select Product' });
  await search.fill('SKU-2');
  await page.getByRole('button', { name: 'Comparison product 2', exact: true }).click();
  await expect(page.locator('[data-comparison-product="2"]')).toBeVisible();
  await search.fill('not-found'); await expect(page.getByText('No products found.', { exact: true })).toBeVisible();
  await search.press('Escape'); await expect(search).toHaveValue('');
});

test('missing and failed products remain removable alongside working columns', async ({ page }) => {
  const table = await setup(page, [1, 2, 3], { unavailable: 2, failed: 3 });
  await expect(table).toContainText('Product unavailable'); await expect(table).toContainText('Could not load product');
  await expect(table.locator('[data-comparison-product="1"]')).toContainText('Comparison product 1');
  await page.getByRole('button', { name: 'Remove product 2 from comparison', exact: true }).click();
  await expect(table.locator('[data-comparison-product]')).toHaveCount(2);
});

test('refresh reads current prices and review configuration hides rating rows', async ({ page }) => {
  const table = await setup(page, [1, 2], { reviewsDisabled: true });
  await expect(table.getByRole('row', { name: /^Customer Rating/ })).toHaveCount(0);
  await page.route('**/api/ecommerce/products/1', r => r.fulfill({ json: { ...product(1), currentPrice: 7 } }));
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await expect(table.getByRole('row', { name: /^Price/ })).toContainText('₹7.00');
});

test('malformed saved identifiers are bounded and another tab can clear selection', async ({ page }) => {
  const table = await setup(page, [1, 1, -2, '3', 2, 3, 4, 5]);
  await expect(table.locator('[data-comparison-product]')).toHaveCount(4);
  await page.evaluate(storageKey => { localStorage.removeItem(storageKey); window.dispatchEvent(new StorageEvent('storage', { key: storageKey, newValue: null })); }, key);
  await expect(page.getByText('Your comparison is empty', { exact: true })).toBeVisible();
});

test('legacy comparison link opens the live comparison table', async ({ page }) => {
  await setup(page, [1]); await page.goto('/compare-product.html');
  await expect(page.getByRole('heading', { name: 'Compare Products', exact: true })).toBeVisible();
  await expect(page.locator('[data-comparison-product="1"]')).toBeVisible();
  await expect(page.locator('app-compare')).not.toContainText('Signature Hooded Wrap Coat');
});

test('catalog comparison button uses the same selection and header count', async ({ page }) => {
  await setup(page); await page.goto('/products');
  const card = page.locator('app-product-card').first();
  await expect(card).toBeVisible(); await card.hover();
  await expect(card.locator('.rbt-card-img .listing-overlay-actions .fa-magnifying-glass-plus')).toHaveCount(1);
  await expect(card.locator('.rbt-card-img .listing-overlay-actions .fa-heart')).toHaveCount(1);
  await expect(card.locator('.prd-btn-grp .listing-compare-link .fa-scale-balanced')).toHaveCount(1);
  await card.getByRole('button', { name: 'Add To Compare', exact: true }).click();
  const tray = page.getByRole('region', { name: 'Comparison selection', exact: true });
  await expect(tray).toContainText('Comparison product 1');
  await page.getByRole('button', { name: 'Close comparison selection' }).click();
  await expect(page.getByRole('link', { name: 'Compare products', exact: true }).filter({ visible: true }).first()).toContainText('1');
});

test('browser storage restrictions keep comparison usable for the current visit', async ({ page }) => {
  const table = await setup(page);
  await page.evaluate(storageKey => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function(name, value) { if (name === storageKey) throw new DOMException('Blocked', 'SecurityError'); original.call(this, name, value); };
  }, key);
  await page.getByRole('searchbox', { name: 'Search and Select Product' }).fill('SKU-2');
  await page.getByRole('button', { name: 'Comparison product 2', exact: true }).click();
  await expect(table.locator('[data-comparison-product="2"]')).toBeVisible();
  await expect(page.getByText('Your browser cannot save this comparison across refreshes.', { exact: true })).toBeVisible();
});

test('opening comparison and refocusing reuse a product request already in progress', async ({ page }) => {
  await setup(page); await page.goto('/product-details?productId=1');
  await expect(page.locator('.detail-product-title')).toHaveText('Comparison product 1');
  let reads = 0, failures = 0, release!: () => void;
  const pending = new Promise<void>(resolve => release = resolve);
  page.on('requestfailed', request => { if (request.url().endsWith('/api/ecommerce/products/1')) failures++; });
  await page.route('**/api/ecommerce/products/1', async route => {
    reads++; await pending; await route.fulfill({ json: product(1) });
  });
  await page.locator('.rbt-single-product-content.ptb--0').getByRole('button', { name: 'Compare Product', exact: true }).click();
  await expect.poll(() => reads).toBe(1);
  await page.getByRole('link', { name: 'Compare Now (1)', exact: true }).click();
  await expect(page).toHaveURL(/\/compare$/);
  await expect(page.getByRole('button', { name: 'Refresh', exact: true })).toBeDisabled();
  await page.evaluate(async () => {
    window.dispatchEvent(new Event('focus')); window.dispatchEvent(new Event('focus'));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  expect(reads).toBe(1); expect(failures).toBe(0);
  release(); await expect(page.locator('[data-comparison-product="1"]')).toContainText('Comparison product 1');
  expect(reads).toBe(1); expect(failures).toBe(0);
});
