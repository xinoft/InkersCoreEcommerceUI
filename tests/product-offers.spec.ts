import { expect, Page, test } from '@playwright/test';

const percentage = { name: 'Private offer', code: 'SAVE25', discountKind: 2, discountValue: 25,
  minimumOrderAmount: 500, maximumDiscount: 200, expiresAt: '2099-12-25T14:00:00Z' };
const flat = { ...percentage, code: 'FLAT100', discountKind: 1, discountValue: 100,
  maximumDiscount: null, expiresAt: null };

/** Keeps coupon discovery independent of item price and proves that browsing never applies a code. */
async function openOffers(page: Page, coupons: object[], failure = false) {
  const mutations: string[] = [];
  await page.route('**/api/ecommerce/categories', r => r.fulfill({ json: [] }));
  await page.route('**/api/ecommerce/auth/me', r => r.fulfill({ status: 401 }));
  await page.route('**/api/ecommerce/products/10', r => r.fulfill({ json: {
    id: 10, name: 'Offer test product', code: 'TEST', slug: 'offer-test', stockCount: 5,
    price: 100, currentPrice: 80, files: [], categories: [], shortDescription: '', fullDescription: '',
    createdTime: '', lastUpdatedTime: '',
  } }));
  await page.route('**/api/ecommerce/cart{,/**}', r => {
    if (r.request().method() !== 'GET') mutations.push(r.request().method());
    return failure ? r.fulfill({ status: 503 }) : r.fulfill({ json: {
      items: [], availableCoupons: coupons, totalQuantity: 0, subtotal: 0,
      stockAdjusted: false, csrfToken: 'test-csrf',
    } });
  });
  await page.goto('/product-details?productId=10');
  await expect(page.locator('app-product-details .detail-product-title')).toHaveText('Offer test product');
  return mutations;
}

for (const mobile of [false, true]) {
  test('real offer terms and copying without applying: ' + (mobile ? 'mobile' : 'desktop'), async ({ page, context }) => {
    if (mobile) await page.setViewportSize({ width: 390, height: 844 });
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    const mutations = await openOffers(page, [percentage, flat,
      { ...percentage, code: 'EXPIRED', expiresAt: '2020-01-01T00:00:00Z' }]);
    const offers = page.getByRole('region', { name: 'Additional Offers', exact: true });
    await expect(offers).toBeVisible();
    await expect(offers.locator('article')).toHaveCount(2);
    const percent = offers.getByRole('article', { name: 'SAVE25', exact: true });
    await expect(percent).toContainText('UP TO 25% OFF');
    await expect(percent).toContainText('₹500.00');
    await expect(percent).toContainText('₹200.00');
    await expect(percent).toContainText('2099');
    const fixed = offers.getByRole('article', { name: 'FLAT100', exact: true });
    await expect(fixed).toContainText('₹100.00 OFF');
    await expect(fixed).toContainText('No expiry');
    await expect(fixed).not.toContainText('Maximum discount');
    await expect(offers).not.toContainText('WELCOME100');
    await percent.getByRole('button', { name: 'Copy coupon SAVE25', exact: true }).click();
    await expect(offers.getByRole('status')).toHaveText('Coupon code copied: SAVE25');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('SAVE25');
    const dimensions = await offers.locator('.offer-cards').evaluate(el => ({
      width: el.clientWidth, scroll: el.scrollWidth, right: el.getBoundingClientRect().right,
    }));
    expect(dimensions.scroll).toBeGreaterThan(dimensions.width);
    expect(dimensions.right).toBeLessThanOrEqual(page.viewportSize()!.width);
    await offers.screenshot({ path: 'test-results/product-offers-' + (mobile ? 'mobile' : 'desktop') + '.png' });
    expect(mutations).toEqual([]);
    expect(errors).toEqual([]);
  });
}

for (const failure of [false, true]) {
  test('hides offers when ' + (failure ? 'coupon loading fails' : 'no coupons are available'), async ({ page }) => {
    await openOffers(page, [], failure);
    await expect(page.getByRole('region', { name: 'Additional Offers', exact: true })).toHaveCount(0);
    await expect(page.locator('app-product-details')).not.toContainText('WELCOME100');
  });
}

test('expired coupons disappear on an open page and clipboard denial is recoverable', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-25T10:00:00Z') });
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: async () => { throw new Error('Permission denied'); } },
  }));
  await openOffers(page, [{ ...percentage, expiresAt: '2026-11-25T10:01:00Z' }]);
  const offers = page.getByRole('region', { name: 'Additional Offers', exact: true });
  await offers.getByRole('button', { name: 'Copy coupon SAVE25', exact: true }).click();
  await expect(offers.getByRole('status')).toContainText('Select and copy the code: SAVE25');
  await page.clock.fastForward(61000);
  await expect(offers).toHaveCount(0);
});
