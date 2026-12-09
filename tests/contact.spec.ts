import { test, expect } from '@playwright/test';
import { mockCart } from './mock-cart';

for (const width of [390, 1440]) {
  test(`guest contact preserves retry identity and displays a receipt at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await mockCart(page, []);
    await page.route('**/api/ecommerce/auth/me', route => route.fulfill({ status: 401 }));
    await page.route('**/api/ecommerce/categories', route => route.fulfill({ json: [] }));
    await page.route('**/api/ecommerce/contact/challenge', route => route.fulfill({ json: { csrfToken: 'contact-token' } }));
    let attempts = 0;
    let operation = '';
    await page.route('**/api/ecommerce/contact', route => {
      const body = route.request().postDataJSON();
      expect(route.request().headers()['x-storefront-csrf']).toBe('contact-token');
      expect(body.message).toBe('Please help with my order.');
      if (!operation) operation = body.operationId;
      expect(body.operationId).toBe(operation);
      return ++attempts === 1 ? route.fulfill({ status: 503, json: { message: 'Please retry.' } })
        : route.fulfill({ json: { reference: operation } });
    });
    await page.goto('/contact');
    await expect(page.locator('[data-storefront-ready]')).toHaveCount(1);
    await page.getByLabel('Name *', { exact: true }).fill('Guest');
    await page.getByLabel('Email address *').fill('guest@example.com');
    await page.getByLabel('Subject *').fill('Order enquiry');
    await page.getByLabel('Your message *').fill('Please help with my order.');
    await page.getByRole('button', { name: 'Send message', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('Please retry.');
    await expect(page.getByLabel('Your message *')).toHaveValue('Please help with my order.');
    await page.getByRole('button', { name: 'Send message', exact: true }).click();
    await expect(page.locator('.contact-success')).toContainText(operation);
    await expect(page.getByLabel('Your message *')).toHaveValue('');
    expect(attempts).toBe(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await page.screenshot({ path: `test-results/contact-${width}.png`, fullPage: true });
  });
}
