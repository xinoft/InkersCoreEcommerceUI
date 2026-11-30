import { expect, Page, test } from '@playwright/test';
import { mockCart } from './mock-cart';

const product = (id: number, stockCount = 5) => ({ id, name: id === 10 ? 'Current product' : 'Cross sell ' + id,
  code: 'SKU-' + id, slug: 'product-' + id, price: 100, currentPrice: id === 10 ? 80 : id === 20 ? 25 : 30,
  stockCount, size: 'XL', shortDescription: '', fullDescription: '', createdTime: '', lastUpdatedTime: '', categories: [],
  files: [{ id, contentType: 'image/svg+xml', isDefault: true, url: '/bundle-' + id + '.svg' }] });
const candidates = [product(20), product(22), product(23)];

async function setup(page: Page, options: { items?: any[]; failure?: boolean; signedIn?: boolean } = {}) {
  const items = options.items ?? candidates;
  await mockCart(page, [product(10), ...items]);
  await page.route('**/api/ecommerce/categories', r => r.fulfill({ json: [] }));
  await page.route('**/api/ecommerce/auth/me', r => options.signedIn
    ? r.fulfill({ json: { id: 7, firstName: 'Customer', email: 'customer@example.com' } }) : r.fulfill({ status: 401 }));
  await page.route('**/api/ecommerce/wishlist{,/**}', r => r.fulfill({ json: { items: [], csrfToken: 'wishlist-csrf' } }));
  await page.route('**/api/ecommerce/products/*/activity', r => r.fulfill({ json: { showSales: false, showViewers: false } }));
  await page.route('**/api/ecommerce/products/*/reviews*', r => r.fulfill({ json: { isEnabled: false, items: [], canReview: false, totalCount: 0, averageRating: 0 } }));
  await page.route('**/api/ecommerce/products/*/upsells', r => r.fulfill({ json: { reviewsEnabled: false, items: [] } }));
  await page.route('**/api/ecommerce/products/*', r => r.fulfill({ json: product(Number(new URL(r.request().url()).pathname.split('/').pop())) }));
  await page.route('**/api/ecommerce/products/*/cross-sells', r => {
    const id = Number(new URL(r.request().url()).pathname.split('/').at(-2));
    return options.failure ? r.fulfill({ status: 503 }) : r.fulfill({ json: id === 10 ? items : [] });
  });
  await page.route('**/bundle-*.svg', r => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="435" height="341"><rect width="435" height="341" fill="#d8d6b2"/></svg>' }));
  await page.goto('/product-details?productId=10');
  await expect(page.locator('.detail-product-title')).toHaveText('Current product');
  return page.getByRole('region', { name: 'Complete the bundle', exact: true });
}

for (const mobile of [false, true]) {
  test('current product plus two cross-sells with one selected cart update: ' + (mobile ? 'mobile' : 'desktop'), async ({ page }) => {
    if (mobile) await page.setViewportSize({ width: 390, height: 844 });
    const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
    const section = await setup(page);
    await expect(section.locator('[data-bundle-product]')).toHaveCount(3);
    expect(await section.locator('[data-bundle-product]').evaluateAll(rows => rows.map(row => row.getAttribute('data-bundle-product')))).toEqual(['10', '20', '22']);
    await expect(section).not.toContainText('Cross sell 23');
    await expect(section).not.toContainText('XL');
    await expect(section.locator('select')).toHaveCount(0);
    await expect(section.locator('.bundle-total')).toContainText('₹135.00');
    await expect(section.getByRole('checkbox', { name: 'Include Current product', exact: true })).toHaveCSS('opacity', '1');
    await section.getByRole('checkbox', { name: 'Include Cross sell 22', exact: true }).uncheck();
    await expect(section.locator('.bundle-total')).toContainText('₹105.00');
    const write = page.waitForRequest(r => r.method() === 'POST' && r.url().endsWith('/cart/bundle'));
    await section.getByRole('button', { name: 'Add To Cart All', exact: true }).click();
    const request = await write;
    expect(request.postDataJSON()).toEqual({ productIds: [10, 20] });
    expect(request.headers()['x-storefront-csrf']).toBe('cart-csrf');
    const cart = page.locator('.rbt-cart-side-menu');
    await expect(cart).toHaveClass(/side-menu-active/);
    await expect(cart).toContainText('Current product'); await expect(cart).toContainText('Cross sell 20');
    await expect(cart).not.toContainText('Cross sell 22');
    await cart.locator('.minicart-close-button').click();
    await section.evaluate(el => window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - 160, behavior: 'instant' }));
    const bounds = await section.boundingBox(); expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
    await section.screenshot({ path: 'test-results/product-cross-sells-' + (mobile ? 'mobile' : 'desktop') + '.png', animations: 'disabled' });
    await section.getByRole('link', { name: 'View Cross sell 20', exact: true }).click();
    await expect(page).toHaveURL(/productId=20/); await expect(section).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

for (const failure of [false, true]) {
  test('hides bundle when ' + (failure ? 'cross-selling is unavailable' : 'no cross-sells exist'), async ({ page }) => {
    const section = await setup(page, { items: [], failure });
    await expect(section).toHaveCount(0);
    await expect(page.locator('app-product-cross-sells')).not.toContainText('Philips PerfectCare');
  });
}

test('sold-out cross-sells remain available to wishlist without allowing an invalid cart selection', async ({ page }) => {
  const section = await setup(page, { items: [product(20, 0)] });
  await expect(section.locator('[data-bundle-product]')).toHaveCount(2);
  const target = section.getByRole('checkbox', { name: 'Include Cross sell 20', exact: true });
  await expect(target).not.toBeChecked();
  await expect(section.locator('.bundle-total')).toContainText('₹80.00');
  await target.check();
  await expect(section.getByRole('button', { name: 'Add To Cart All', exact: true })).toBeDisabled();
  await expect(section.getByRole('button', { name: 'Add All To Wishlist', exact: true })).toBeEnabled();
  await expect(section).toContainText('Deselect products that are out of stock');
});

test('wishlist saves selected products and skips existing entries', async ({ page }) => {
  const writes: number[] = [], saved = new Set([10]);
  // Register the stateful handler after setup's default route, but before the click.
  const section = await setup(page, { signedIn: true });
  await page.unroute('**/api/ecommerce/wishlist{,/**}');
  await page.route('**/api/ecommerce/wishlist{,/**}', async route => {
    const request = route.request();
    if (request.method() === 'POST') {
      expect(request.headers()['x-storefront-csrf']).toBe('wishlist-csrf');
      const id = Number(new URL(request.url()).pathname.split('/').pop()); writes.push(id); saved.add(id);
    }
    await route.fulfill({ json: { items: [...saved].map(id => ({ productId: id, product: product(id), savedPrice: product(id).currentPrice, addedAt: '', priceChanged: false })), csrfToken: 'wishlist-csrf' } });
  });
  await page.reload();
  await expect(section.locator('[data-bundle-product]')).toHaveCount(3);
  await section.getByRole('button', { name: 'Add All To Wishlist', exact: true }).click();
  await expect(section.getByRole('status')).toHaveText('Selected products are saved to your wishlist.');
  expect(writes).toEqual([20, 22]);
});

test('guest wishlist opens the existing sign-in popup', async ({ page }) => {
  let writes = 0; page.on('request', r => { if (r.method() === 'POST' && r.url().includes('/wishlist')) writes++; });
  const section = await setup(page);
  await expect(page.locator('app-product-details')).toHaveAttribute('data-storefront-ready', 'true');
  await section.getByRole('button', { name: 'Add All To Wishlist', exact: true }).click();
  await expect(page.locator('#signinModal')).toBeVisible(); expect(writes).toBe(0);
});

test('cart failure leaves the bundle open and displays the shared error', async ({ page }) => {
  const section = await setup(page);
  await page.route('**/api/ecommerce/cart/bundle', r => r.fulfill({ status: 409, json: { message: 'Stock changed. Try again.' } }));
  await section.getByRole('button', { name: 'Add To Cart All', exact: true }).click();
  await expect(section.getByRole('status')).toContainText('Stock changed. Try again.');
  await expect(section.getByRole('button', { name: 'Add To Cart All', exact: true })).toBeEnabled();
  await expect(page.locator('.rbt-cart-side-menu')).not.toHaveClass(/side-menu-active/);
});
