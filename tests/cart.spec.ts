import { mockCart } from './mock-cart';
import { test, expect } from '@playwright/test';
const product = { id: 10, name: 'API Shirt', code: 'SHIRT-10', slug: 'shirt', stockCount: 3,
  shortDescription: 'A shirt', fullDescription: '', createdTime: '', lastUpdatedTime: '', categories: [], files: [] };
for (const mobile of [false, true]) {
  test('persistent cart: ' + (mobile ? 'mobile' : 'desktop'), async ({ page }) => {
    const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
    if (mobile) await page.setViewportSize({ width: 390, height: 844 });
    await page.route('**/api/ecommerce/categories', r => r.fulfill({ json: [] }));
    await page.route('**/api/ecommerce/auth/me', r => r.fulfill({ status: 401 }));
    await page.route('**/api/ecommerce/products*', r => r.fulfill({ json: { items: [product, { ...product, id: 11, name: 'Sold out', stockCount: 0 }], totalCount: 2 } }));
    await mockCart(page, [product]);
    await page.goto('/products');
    await expect(page.locator('.rbt-preloader')).toBeHidden();
    const card = page.locator('app-product-card [data-product-id="10"]');
    await expect(page.locator('app-product-card [data-product-id="11"] app-add-to-cart button')).toBeDisabled();
    await card.getByRole('button', { name: 'Add To Cart', exact: true }).click();
    const side = page.locator('.rbt-cart-side-menu');
    await expect(side).toHaveClass(/side-menu-active/);
    await expect(side.locator('[data-cart-product-id]')).toHaveCount(1);
    const quantity = side.getByRole('spinbutton', { name: 'Quantity of API Shirt', exact: true });
    await expect(quantity).toHaveValue('1');
    await expect(side.getByRole('button', { name: 'Decrease quantity of API Shirt' })).toBeDisabled();
    await side.getByRole('button', { name: 'Increase quantity of API Shirt' }).click();
    await expect(quantity).toHaveValue('2');
    await side.getByRole('button', { name: 'Increase quantity of API Shirt' }).click();
    await expect(quantity).toHaveValue('3');
    await expect(side.getByRole('button', { name: 'Increase quantity of API Shirt' })).toBeDisabled();
    await side.getByRole('button', { name: 'Decrease quantity of API Shirt' }).click();
    await expect(quantity).toHaveValue('2');
    await side.getByRole('link', { name: 'View Cart' }).click();
    await expect(page).toHaveURL(/\/cart(?:\.html)?$/);
    const cart = page.locator('app-cart app-cart-items[layout="page"]');
    const cartQuantity = cart.getByRole('spinbutton', { name: 'Quantity of API Shirt', exact: true });
    await expect(cartQuantity).toHaveValue('2');
    await cartQuantity.fill('0'); await cartQuantity.press('Tab'); await expect(cartQuantity).toHaveValue('2');
    await cartQuantity.fill('100'); await cartQuantity.press('Tab'); await expect(cartQuantity).toHaveValue('2');
    await expect(cart).toContainText('exceeds available stock');
    await page.reload();
    await expect(cartQuantity).toHaveValue('2');
    await cart.getByRole('button', { name: 'Decrease quantity of API Shirt' }).click();
    await expect(cartQuantity).toHaveValue('1');
    await expect(page.locator('header .rbt-mini-cart .access-box-count').first()).toHaveText('1');
    await cart.getByRole('button', { name: 'Remove API Shirt' }).click();
    await expect(cart).toContainText('Your cart is empty');
    await page.reload(); await expect(cart).toContainText('Your cart is empty');
    expect(errors).toEqual([]);
  });
}

test('cart thumbnails stay the same size and clear and refresh share a compact toolbar', async ({ page }) => {
  const sample = (id: number, name: string, orientation: string) => ({ ...product, id, name, currentPrice: 1000,
    files: [{ id, name: 'Photo', contentType: 'image/svg+xml', fileSize: 100, isDefault: true, url: '/cart-photo-' + orientation + '.svg' }] });
  let items = [sample(10, 'Kanchi Cotton – Dark red Saree with a very long decorative golden border', 'portrait'), sample(11, 'Dark pink saree', 'landscape')]
    .map(product => ({ product, quantity: 1, lineTotal: 1000 }));
  let adjusted = true;
  await page.route('**/api/ecommerce/categories', route => route.fulfill({ json: [] }));
  await page.route('**/api/ecommerce/auth/me', route => route.fulfill({ status: 401 }));
  await page.route('**/cart-photo-*.svg', route => {
    const portrait = route.request().url().includes('portrait');
    const width = portrait ? 60 : 480, height = portrait ? 120 : 240;
    return route.fulfill({ contentType: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="maroon"/></svg>` });
  });
  await page.route('**/api/ecommerce/cart{,/**}', route => {
    const request = route.request();
    if (request.method() === 'POST' && request.url().endsWith('/refresh')) adjusted = false;
    if (request.method() === 'DELETE') items = [];
    return route.fulfill({ json: { items, subtotal: items.length * 1000, totalQuantity: items.length, stockAdjusted: adjusted, csrfToken: 'cart-csrf' } });
  });
  await page.goto('/cart');
  await expect(page.locator('.rbt-preloader')).toBeHidden();
  const cart = page.locator('app-cart app-cart-items[layout="page"]');
  const photos = cart.locator('.page-cart-table .product-thumbnail img');
  await expect(photos).toHaveCount(2);
  await expect.poll(() => photos.evaluateAll(images => images.every(img => (img as HTMLImageElement).naturalWidth > 0))).toBe(true);
  const sizes = await photos.evaluateAll(images => images.map(img => ({ width: img.getBoundingClientRect().width, height: img.getBoundingClientRect().height })));
  expect(sizes[0]).toEqual(sizes[1]);
  expect(sizes[0].width).toBe(88);
  expect(sizes[0].height).toBe(96);
  const clear = cart.getByRole('button', { name: 'Clear cart' });
  const refresh = cart.getByRole('button', { name: 'Refresh cart' });
  await expect(cart).toContainText('Your cart was updated');
  const clearBox = (await clear.boundingBox())!, refreshBox = (await refresh.boundingBox())!;
  expect(clearBox.height).toBeLessThanOrEqual(32);
  expect(Math.abs(clearBox.y - refreshBox.y)).toBeLessThan(1);
  await refresh.click();
  await expect(refresh).toHaveCount(0);
  await clear.click();
  await expect(cart).toContainText('Your cart is empty.');
});
