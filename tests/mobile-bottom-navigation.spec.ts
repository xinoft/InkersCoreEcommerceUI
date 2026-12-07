import { expect, Page, test } from '@playwright/test';
import { mockCart } from './mock-cart';

const pages = ['/home', '/products', '/product-details', '/cart', '/checkout', '/wishlist', '/compare', '/account', '/addresses', '/order-history'];

async function setup(page: Page): Promise<void> {
  await mockCart(page);
  await page.route('**/api/ecommerce/auth/me', route => route.fulfill({ status: 401 }));
  await page.route('**/api/ecommerce/auth/challenge', route => route.fulfill({ json: { clientId: '', nonce: '', csrfToken: 'test' } }));
  await page.route('**/api/ecommerce/categories', route => route.fulfill({ json: [] }));
  await page.route('**/api/ecommerce/products?*', route => route.fulfill({ json: { items: [], page: 1, pageSize: 20, totalCount: 0 } }));
  await page.route('**/api/ecommerce/homepage', route => route.fulfill({ json: {
    designId: 1, isCustomized: true, carouselEnabled: false, slides: [], headingStripEnabled: false,
    collection: { isEnabled: false }, recommendations: { isEnabled: false }, banners: { isEnabled: false },
    clearance: { isEnabled: false }, weeklyItem: { isEnabled: false }, lookbook: { isEnabled: false }
  } }));
}

for (const route of pages) {
  test(`mobile bottom menu is fixed and visible on ${route}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await setup(page);
    await page.goto(route);
    await expect(page.locator('[data-storefront-ready]')).toHaveCount(1);
    const nav = page.getByRole('navigation', { name: 'Mobile navigation' });
    await expect(nav).toBeVisible();
    await expect(page.locator('.rbt-toolbar')).toHaveCount(1);
    await expect(nav.getByRole('link')).toHaveCount(5);
    const bounds = await nav.boundingBox();
    expect(bounds!.x).toBe(0);
    expect(bounds!.width).toBe(390);
    expect(bounds!.y + bounds!.height).toBeCloseTo(844, 0);
    for (const link of await nav.getByRole('link').all()) {
      const size = await link.boundingBox();
      expect(size!.height).toBeGreaterThanOrEqual(44);
    }
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(nav).toBeVisible();
    expect(await nav.boundingBox()).toEqual(bounds);
  });
}

test('mobile menu stays mounted across navigation and opens the current profile dialog', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await setup(page);
  await page.goto('/account');
  const nav = page.getByRole('navigation', { name: 'Mobile navigation' });
  await expect(nav).toBeVisible();
  for (const [name, route] of [['Shop', '/products'], ['Wishlist', '/wishlist'], ['Compare products', '/compare'], ['Home', '/']]) {
    await nav.getByRole('link', { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${route}$`));
    await expect(nav).toBeVisible();
    await expect(page.locator('.rbt-toolbar')).toHaveCount(1);
  }
  await expect(page.locator('[data-storefront-ready]')).toHaveCount(1);
  await nav.getByRole('link', { name: 'Profile' }).click();
  await expect(page.locator('#signinModal')).toBeVisible();
});

test('desktop does not display or reserve room for the mobile menu', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await setup(page);
  await page.goto('/products');
  await expect(page.locator('app-mobile-bottom-navigation')).toBeHidden();
  await expect(page.locator('header')).toBeVisible();
});
