import { expect, Page, test } from '@playwright/test';
import { mockCart } from './mock-cart';

const address = { id: 1, name: 'Home', phone: '1234567890', line1: 'First street', line2: '', line3: '',
  pincode: '679521', countryId: 1, stateId: 2, cityId: 3, stateName: 'Kerala', cityName: 'Ottapalam', countryName: 'India' };

async function setup(page: Page, itemCount: number) {
  const products = Array.from({ length: itemCount }, (_, index) => ({ id: index + 1, name: `Saree ${index + 1}`,
    code: `SKU-${index + 1}`, slug: `saree-${index + 1}`, stockCount: 2, currentPrice: 1000, files: [], categories: [] }));
  await mockCart(page, products, products.map(product => ({ id: product.id, quantity: 1 })));
  await page.route('**/api/ecommerce/categories', route => route.fulfill({ json: [] }));
  await page.route('**/api/ecommerce/auth/me', route => route.fulfill({ json: { id: 7, firstName: 'Test', lastName: 'Customer', email: 'customer@example.test', phone: '1234567890' } }));
  await page.route('**/api/ecommerce/wishlist', route => route.fulfill({ json: { items: [], csrfToken: 'csrf' } }));
  await page.route('**/api/ecommerce/addresses{,/**}', route => route.fulfill({ json: { addresses: [address], defaultId: 1, csrfToken: 'csrf' } }));
  await page.route(/\/api\/ecommerce\/checkout(?:\?.*)?$/, route => route.fulfill({ json: { quote: { deliveryCharge: 80 }, csrfToken: 'csrf' } }));
  await page.goto('/cart');
  await expect(page.locator('app-cart app-cart-items[layout="page"] [data-cart-product-id]')).toHaveCount(itemCount);
  await expect(page.locator('app-cart-delivery-address .cart-selected-address')).toBeVisible();
  const row = page.locator('.cart-scroll-layout');
  await expect(row).toContainText('₹80.00');
  return row;
}

for (const itemCount of [1, 12]) {
  test(`the shorter ${itemCount === 1 ? 'cart list' : 'delivery summary'} stays pinned while the taller column scrolls`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 800 });
    const row = await setup(page, itemCount);
    const panels = row.locator('.cart-sticky-panel');
    const shorter = itemCount === 1 ? 0 : 1;
    const taller = 1 - shorter;
    const heights = await panels.evaluateAll(elements => elements.map(el => el.getBoundingClientRect().height));
    expect(heights[taller] - heights[shorter]).toBeGreaterThan(150);
    const sticky = panels.nth(shorter);
    const start = await sticky.evaluate(el => ({ top: el.getBoundingClientRect().top + window.scrollY, inset: parseFloat(getComputedStyle(el).top) }));
    const positions = async (distance: number) => {
      await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), start.top - start.inset + distance);
      return panels.evaluateAll(elements => elements.map(el => el.getBoundingClientRect().top));
    };
    const initial = await positions(15);
    const later = await positions(95);
    expect(Math.abs(initial[shorter] - start.inset)).toBeLessThan(3);
    expect(Math.abs(later[shorter] - initial[shorter])).toBeLessThan(3);
    expect(initial[taller] - later[taller]).toBeGreaterThan(65);
    const boundary = await row.evaluate(el => el.getBoundingClientRect().bottom + window.scrollY);
    await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), boundary - 20);
    const rowBox = await row.boundingBox();
    const panelBox = await sticky.boundingBox();
    expect(panelBox!.y + panelBox!.height).toBeLessThanOrEqual(rowBox!.y + rowBox!.height + 2);
  });
}

test('mobile cart columns remain in normal page flow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const row = await setup(page, 2);
  expect(await row.locator('.cart-sticky-panel').evaluateAll(elements => elements.map(el => getComputedStyle(el).position))).not.toContain('sticky');
});
