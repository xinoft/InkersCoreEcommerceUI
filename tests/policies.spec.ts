import { test, expect } from '@playwright/test';
import { mockCart } from './mock-cart';

for (const width of [390, 1440]) {
  test(`public policies and anchor navigation at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await mockCart(page, []);
    await page.route('**/api/ecommerce/auth/me', route => route.fulfill({ status: 401 }));
    await page.route('**/api/ecommerce/categories', route => route.fulfill({ json: [] }));
    await page.goto('/policies#shipping-policy');
    await expect(page.locator('[data-storefront-ready]')).toHaveCount(1);
    await expect(page.getByRole('heading', { name: 'Store policies', exact: true })).toBeVisible();
    const shipping = page.locator('#shipping-policy');
    await expect(shipping).toBeInViewport();
    await expect.poll(() => shipping.evaluate(section => section.getBoundingClientRect().top)).toBeGreaterThanOrEqual(60);
    await page.getByRole('navigation', { name: 'Store policy sections' }).getByRole('link', { name: 'Cancellation, Returns & Refunds' }).click();
    await expect(page).toHaveURL(/\/policies#cancellation-and-refunds$/);
    await expect(page.locator('#cancellation-and-refunds')).toBeInViewport();
    await expect(page.locator('#cancellation-and-refunds')).toContainText('within 24 hours');
    await expect(page.locator('#terms-and-conditions')).toContainText('Cash on Delivery (COD) is not available');
    await expect(page.locator('app-footer a[href="/policies#privacy-policy"]')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await page.goto('/policies');
    await expect(page.locator('[data-storefront-ready]')).toHaveCount(1);
    await page.screenshot({ path: `test-results/policies-${width}.png` });
  });
}
