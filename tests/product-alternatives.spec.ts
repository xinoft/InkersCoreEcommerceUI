import { expect, Page, test } from '@playwright/test';
import { mockCart } from './mock-cart';

const product = (id: number) => ({ id, name: 'Alternative ' + id, code: 'SKU-' + id, slug: 'alternative-' + id,
  price: 100, currentPrice: 80, stockCount: id === 21 ? 0 : 5, shortDescription: '', fullDescription: '',
  createdTime: '', lastUpdatedTime: '', categories: [{ id: 1, name: 'Category', uniqueKey: 'category' }],
  files: [{ id, name: 'Product image', contentType: 'image/svg+xml', isDefault: true, fileSize: 100, url: '/upsell-' + id + '.svg' }] });
const alternatives = [20, 21, 22, 23, 24].map(id => ({ product: product(id), reviewCount: id === 20 ? 2 : 0, averageRating: id === 20 ? 4.5 : 0 }));

async function setup(page: Page, options: { items?: typeof alternatives; enabled?: boolean; failure?: boolean } = {}) {
  await mockCart(page, alternatives.map(item => item.product));
  await page.route('**/api/ecommerce/categories', r => r.fulfill({ json: [] }));
  await page.route('**/api/ecommerce/auth/me', r => r.fulfill({ status: 401 }));
  await page.route('**/api/ecommerce/products/*/activity', r => r.fulfill({ json: { showSales: false, showViewers: false } }));
  await page.route('**/api/ecommerce/products/*/reviews*', r => r.fulfill({ json: {
    isEnabled: options.enabled !== false, items: [], canReview: false, ownReview: null, totalCount: 0, averageRating: 0, page: 1, pageSize: 10,
  } }));
  await page.route('**/api/ecommerce/products/*', r => {
    const id = Number(new URL(r.request().url()).pathname.split('/').pop());
    return r.fulfill({ json: id === 10 ? { ...product(10), name: 'Source product' } : product(id) });
  });
  await page.route('**/api/ecommerce/products/*/upsells', r => {
    expect(r.request().headers()['authorization']).toBeUndefined();
    const id = Number(new URL(r.request().url()).pathname.split('/').at(-2));
    return options.failure ? r.fulfill({ status: 503 }) : r.fulfill({ json: { reviewsEnabled: options.enabled !== false, items: id === 10 ? (options.items ?? alternatives) : [] } });
  });
  await page.route('**/upsell-*.svg', r => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#d8d6b2"/></svg>' }));
  await page.goto('/product-details?productId=10');
  await expect(page.locator('.detail-product-title')).toHaveText('Source product');
  return page.getByRole('region', { name: 'Alternative For This Product', exact: true });
}

for (const mobile of [false, true]) {
  test('live alternatives stay bounded, navigate and add the selected product: ' + (mobile ? 'mobile' : 'desktop'), async ({ page }) => {
    if (mobile) await page.setViewportSize({ width: 390, height: 844 });
    const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
    const section = await setup(page);
    await expect(section.locator('article')).toHaveCount(4);
    await expect(section).not.toContainText('Alternative 24');
    expect(await section.locator('article').evaluateAll(rows => rows.map(row => row.getAttribute('data-alternative-product'))))
      .toEqual(['20', '22', '23', '21']);
    const first = section.locator('[data-alternative-product="20"]');
    await expect(first.locator('img')).toHaveAttribute('src', '/upsell-20.svg');
    await expect(first.locator('app-product-price')).toContainText('₹80.00');
    await expect(first.locator('app-product-price del')).toHaveText('₹100.00');
    await expect(first.getByLabel('Product rating', { exact: true })).toHaveAttribute('title', '4.5 out of 5 stars · 2 reviews');
    await expect(section.locator('[data-alternative-product="21"]').getByRole('button', { name: 'Out of stock', exact: true })).toBeDisabled();
    await first.getByRole('button', { name: 'Add', exact: true }).click();
    const sideCart = page.locator('.rbt-cart-side-menu');
    await expect(sideCart).toHaveClass(/side-menu-active/); await expect(sideCart).toContainText('Alternative 20');
    await sideCart.locator('.minicart-close-button').click();
    await section.evaluate(el => window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - 160, behavior: 'instant' }));
    const bounds = await section.boundingBox(); expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
    await section.screenshot({ path: 'test-results/product-alternatives-' + (mobile ? 'mobile' : 'desktop') + '.png', animations: 'disabled' });
    await first.getByRole('link', { name: 'View Alternative 20', exact: true }).click();
    await expect(page).toHaveURL(/productId=20/); await expect(page.locator('.detail-product-title')).toHaveText('Alternative 20');
    await expect(section).toHaveCount(0); expect(errors).toEqual([]);
  });
}

for (const failure of [false, true]) {
  test('hides alternatives when ' + (failure ? 'the optional read fails' : 'no upsells exist'), async ({ page }) => {
    const section = await setup(page, { items: [], failure });
    await expect(section).toHaveCount(0);
    await expect(page.locator('app-product-alternatives')).not.toContainText('Sony Alpha');
  });
}

test('review configuration hides stars while keeping existing alternatives', async ({ page }) => {
  const section = await setup(page, { items: alternatives.slice(0, 1), enabled: false });
  await expect(section.locator('article')).toHaveCount(1);
  await expect(section.locator('app-product-rating')).toHaveCount(0);
});

test('missing images use an empty image slot without an unrelated sample photo', async ({ page }) => {
  const section = await setup(page, { items: [{ ...alternatives[0], product: { ...product(20), files: [] } }] });
  await expect(section.locator('article')).toHaveCount(1);
  await expect(section.locator('img')).toHaveCount(0);
  await expect(section.locator('.alternative-image .fa-image')).toBeVisible();
});
