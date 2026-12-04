import { expect, Page, test } from '@playwright/test';
import { mockCart } from './mock-cart';

const product = (id: number, longDescription = false) => ({
  id, name: `Saree ${id}`, code: `SKU-${id}`, slug: `saree-${id}`,
  price: 1200, currentPrice: 1100, stockCount: 1, shortDescription: 'Cotton saree',
  fullDescription: longDescription ? Array.from({ length: 40 }, () => '<p>Detailed fabric, weaving and care information for this saree.</p>').join('') : '<p>Cotton weave.</p>',
  createdTime: '', lastUpdatedTime: '', categories: [], files: [],
});

async function setup(page: Page, longDescription: boolean) {
  await page.addInitScript(() => localStorage.setItem('inkers.recently-viewed.v1', '[2,3,4,5,6]'));
  await mockCart(page, []);
  await page.route('**/api/ecommerce/categories', route => route.fulfill({ json: [] }));
  await page.route('**/api/ecommerce/auth/me', route => route.fulfill({ status: 401 }));
  await page.route('**/api/ecommerce/products/*/activity', route => route.fulfill({ json: { showSales: false, showViewers: false } }));
  await page.route('**/api/ecommerce/products/*/reviews*', route => route.fulfill({ json: { isEnabled: false, items: [], totalCount: 0 } }));
  await page.route('**/api/ecommerce/products/*/upsells', route => route.fulfill({ json: { reviewsEnabled: false, items: [] } }));
  await page.route('**/api/ecommerce/products/*/cross-sells', route => route.fulfill({ json: [] }));
  await page.route('**/api/ecommerce/products/*/similar', route => route.fulfill({ json: { viewerWindowMinutes: 5, items: [] } }));
  await page.route('**/api/ecommerce/products/*/frequently-bought-together', route => route.fulfill({ json: [] }));
  await page.route('**/api/ecommerce/products/*', route => {
    const id = Number(new URL(route.request().url()).pathname.split('/').pop());
    return route.fulfill({ json: product(id, id === 1 && longDescription) });
  });
  await page.goto('/product-details?productId=1');
  await expect(page.locator('.detail-product-title')).toHaveText('Saree 1');
  await expect(page.locator('app-recently-viewed .recent-product-row')).toHaveCount(5);
  return page.locator('.detail-tab-panels');
}

async function panelPositions(page: Page, anchor: number, offset: number) {
  await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), anchor + offset);
  return page.locator('.detail-tab-panel').evaluateAll(panels => panels.map(panel => panel.getBoundingClientRect().top));
}

for (const longDescription of [false, true]) {
  test(`the shorter ${longDescription ? 'recommendations' : 'description'} panel remains pinned while the taller one scrolls`, async ({ page }) => {
    const row = await setup(page, longDescription);
    const panels = row.locator('.detail-tab-panel');
    const heights = await panels.evaluateAll(elements => elements.map(element => element.getBoundingClientRect().height));
    const shorter = longDescription ? 1 : 0;
    const taller = 1 - shorter;
    expect(heights[taller] - heights[shorter]).toBeGreaterThan(280);
    const anchor = await row.evaluate(element => element.getBoundingClientRect().top + window.scrollY);
    const initial = await panelPositions(page, anchor, 150);
    const scrolled = await panelPositions(page, anchor, 250);
    expect(Math.abs(scrolled[shorter] - initial[shorter])).toBeLessThan(3);
    expect(initial[taller] - scrolled[taller]).toBeGreaterThan(80);
  });
}

test('stacked mobile panels remain in the normal page flow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const row = await setup(page, false);
  expect(await row.locator('.detail-tab-panel').evaluateAll(panels => panels.map(panel => getComputedStyle(panel).position)))
    .not.toContain('sticky');
});
