import { expect, test } from '@playwright/test';
import { mockCart } from './mock-cart';

for (const width of [390, 1440]) {
  test(`empty cart disables checkout and blocks direct URLs at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await mockCart(page, []);
    await page.route('**/api/ecommerce/auth/me', route => route.fulfill({ status: 401 }));
    await page.route('**/api/ecommerce/categories', route => route.fulfill({ json: [] }));
    await page.route('**/api/ecommerce/social-links', route => route.fulfill({ json: [] }));
    for (const path of ['/checkout', '/checkout-delivery-step-one.html']) {
      await page.goto(path); await expect(page).toHaveURL(/\/cart$/);
      await expect(page.locator('app-checkout')).toHaveCount(0);
    }
    const checkout = page.locator('app-cart .rbt-cart-page .checkout-btn button');
    await expect(checkout).toBeDisabled();
    await expect(checkout).toHaveCSS('background-color', 'rgb(228, 229, 231)');
    await page.getByRole('link', { name: 'Cart', exact: true }).first().click();
    const drawer = page.locator('.rbt-cart-side-menu');
    await expect(drawer.locator('.checkout-btn button')).toBeDisabled();
    await expect(drawer.locator('a[href="/checkout"]')).toHaveCount(0);
  });
}

test('clearing the cart while on checkout returns to the cart page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const product = { id: 10, name: 'Cotton Saree', code: 'HUG72', slug: 'cotton-saree', stockCount: 3, currentPrice: 100, files: [], categories: [] };
  await mockCart(page, [product], [{ id: 10, quantity: 1 }]);
  await page.route('**/api/ecommerce/auth/me', route => route.fulfill({ status: 401 }));
  await page.route('**/api/ecommerce/categories', route => route.fulfill({ json: [] }));
  await page.goto('/checkout');
  await expect(page.getByRole('heading', { name: 'Sign in to checkout' })).toBeVisible();
  await expect(page.locator('.rbt-preloader')).toBeHidden();
  await page.getByRole('link', { name: 'Cart', exact: true }).first().click();
  await page.locator('.rbt-cart-side-menu').getByRole('button', { name: 'Clear cart', exact: true }).click();
  await expect(page).toHaveURL(/\/cart$/);
  await expect(page.locator('app-checkout')).toHaveCount(0);
});

test('an empty signed-in cart without payment recovery cannot enter checkout', async ({ page }) => {
  await mockCart(page, []);
  await page.route('**/api/ecommerce/auth/me', route => route.fulfill({ json: { id: 7, firstName: 'Test', lastName: 'Customer', email: 'test@example.test', phone: null } }));
  await page.route('**/api/ecommerce/payments/active', route => route.fulfill({ status: 204 }));
  await page.route('**/api/ecommerce/checkout/addresses', route => route.fulfill({ json: { addresses: [], csrfToken: 'test' } }));
  await page.route('**/api/ecommerce/categories', route => route.fulfill({ json: [] }));
  await page.goto('/checkout'); await expect(page).toHaveURL(/\/cart$/);
  await expect(page.locator('app-checkout')).toHaveCount(0);
});
