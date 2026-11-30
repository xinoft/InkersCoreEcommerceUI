import { expect, Page, test } from '@playwright/test';
import { mockCart } from './mock-cart';

const approved = { id: 1, author: 'Customer S.', rating: 4, title: 'Great product', comment: '<script>bad()</script> Honest feedback', createdAt: '2026-11-25T10:00:00Z' };
const initial = () => ({ isEnabled: true, canReview: true, ownReview: null as any, items: [approved],
  averageRating: 4, totalCount: 1, page: 1, pageSize: 10, csrfToken: 'review-csrf' });

/** Supplies only API-approved public content and server-owned private eligibility to the live page. */
async function setup(page: Page, options: { signedIn?: boolean; enabled?: boolean; eligible?: boolean; own?: any; empty?: boolean; returns?: boolean; returnDays?: number | null } = {}) {
  const state = initial();
  state.isEnabled = options.enabled ?? true; state.canReview = options.eligible ?? true; state.ownReview = options.own ?? null;
  if (options.empty) { state.items = []; state.totalCount = 0; state.averageRating = 0; }
  if (!state.isEnabled) { state.items = []; state.totalCount = 0; state.averageRating = 0; state.canReview = false; }
  await mockCart(page);
  await page.route('**/api/ecommerce/categories', r => r.fulfill({ json: [] }));
  await page.route('**/api/ecommerce/auth/me', r => options.signedIn === false ? r.fulfill({ status: 401 }) :
    r.fulfill({ json: { id: 2, firstName: 'Customer', lastName: 'S', email: 'customer@example.test' } }));
  await page.route('**/api/ecommerce/wishlist{,/**}', r => r.fulfill({ json: { items: [], csrfToken: 'wishlist-csrf' } }));
  await page.route('**/api/ecommerce/products/10', r => r.fulfill({ json: {
    id: 10, name: 'Review product', code: 'TEST', slug: 'review', price: 100, currentPrice: 80, stockCount: 4,
    shortDescription: '', fullDescription: '', categories: [], files: [], createdTime: '', lastUpdatedTime: '',
    isReturnEligible: options.returns ?? false, returnDays: options.returnDays ?? null,
  } }));
  const submissions: any[] = [];
  await page.route('**/api/ecommerce/products/10/reviews*', async r => {
    if (r.request().method() === 'POST') {
      expect(r.request().headers()['x-storefront-csrf']).toBe('review-csrf');
      const body = r.request().postDataJSON(); submissions.push(body);
      state.ownReview = { ...body, version: 'v2', status: 1, reason: null };
      state.items = []; state.averageRating = 0; state.totalCount = 0;
      await r.fulfill({ status: 204 });
    } else await r.fulfill({ json: state });
  });
  await page.goto('/product-details?productId=10');
  await expect(page.locator('.detail-product-title')).toHaveText('Review product');
  return { state, submissions };
}

for (const mobile of [false, true]) {
  test('purchased customer submits for approval and public content is escaped: ' + (mobile ? 'mobile' : 'desktop'), async ({ page }) => {
    if (mobile) await page.setViewportSize({ width: 390, height: 844 });
    const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
    const { submissions } = await setup(page);
    await expect(page.getByLabel('Product rating', { exact: true })).toHaveAttribute('title', '4.0 out of 5 stars · 1 review');
    await page.locator('#rbt-reviews-tab').click();
    const reviews = page.getByRole('region', { name: 'Product reviews', exact: true });
    await expect(reviews).toContainText('Verified purchase');
    await expect(reviews).toContainText('<script>bad()</script> Honest feedback');
    expect(await reviews.locator('script').count()).toBe(0);
    await reviews.getByRole('button', { name: 'Write a review', exact: true }).click();
    await reviews.getByLabel('Rating', { exact: true }).selectOption({ label: '3 stars' });
    await reviews.getByLabel('Title', { exact: true }).fill('My review');
    await reviews.getByLabel('Your review', { exact: true }).fill('My actual purchase experience.');
    await reviews.evaluate(el => window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - 160, behavior: 'instant' }));
    await reviews.screenshot({ path: 'test-results/product-review-form-' + (mobile ? 'mobile' : 'desktop') + '.png' });
    await reviews.getByRole('button', { name: 'Submit review', exact: true }).click();
    await expect(reviews).toContainText('Pending approval');
    await expect(reviews).toContainText('Your review was submitted for approval.');
    expect(submissions).toEqual([{ rating: 3, title: 'My review', comment: 'My actual purchase experience.', version: null }]);
    await expect(page.getByLabel('Product rating', { exact: true })).toHaveAttribute('title', 'No reviews yet');
    const bounds = await reviews.boundingBox(); expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
    await reviews.evaluate(el => window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - 160, behavior: 'instant' }));
    await reviews.screenshot({ path: 'test-results/product-reviews-' + (mobile ? 'mobile' : 'desktop') + '.png' });
    expect(errors).toEqual([]);
  });
}

test('empty reviews show grey stars with a hover label and the saved return window', async ({ page }) => {
  await setup(page, { empty: true, returns: true, returnDays: 14 });
  const rating = page.getByLabel('Product rating', { exact: true });
  await rating.hover();
  await expect(rating).toHaveAttribute('title', 'No reviews yet');
  await expect(rating.locator('.rating-star')).toHaveCount(5);
  expect(await rating.locator('.star-fill').evaluateAll(stars => stars.map(star => (star as HTMLElement).style.width)))
    .toEqual(['0%', '0%', '0%', '0%', '0%']);
  await expect(rating.locator('.rating-star').first()).toHaveCSS('color', 'rgb(201, 205, 211)');
  await expect(page.locator('.product-return-policy')).toHaveText('14 Days Return Policy');
  await expect(page.locator('.product-rating-policy .rbt-text-swiper-container')).toHaveCount(0);
});

test('approved averages fill fractional stars and unavailable returns stay hidden', async ({ page }) => {
  const { state } = await setup(page, { returns: false, returnDays: 14 });
  state.averageRating = 4.5; state.totalCount = 2;
  await page.locator('#rbt-reviews-tab').click();
  await page.getByRole('button', { name: 'Reload reviews', exact: true }).click();
  const rating = page.getByLabel('Product rating', { exact: true });
  await expect(rating).toHaveAttribute('title', '4.5 out of 5 stars · 2 reviews');
  expect(await rating.locator('.star-fill').evaluateAll(stars => stars.map(star => (star as HTMLElement).style.width)))
    .toEqual(['100%', '100%', '100%', '100%', '50%']);
  await expect(page.locator('.product-return-policy')).toHaveCount(0);
});

test('disabled configuration hides the review tab and all product rating summaries', async ({ page }) => {
  await setup(page, { enabled: false });
  await expect(page.locator('#rbt-reviews-tab')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Product reviews', exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Product rating', { exact: true })).toHaveCount(0);
});

test('disabling reviews during a visit returns the open tab to the description', async ({ page }) => {
  const { state } = await setup(page);
  await page.locator('#rbt-reviews-tab').click();
  const reviews = page.getByRole('region', { name: 'Product reviews', exact: true });
  state.isEnabled = false; state.items = []; state.totalCount = 0; state.ownReview = null; state.canReview = false;
  await reviews.getByRole('button', { name: 'Reload reviews', exact: true }).click();
  await expect(page.locator('#rbt-reviews-tab')).toHaveCount(0);
  await expect(page.locator('#rbt-description-tab')).toHaveClass(/active/);
  await expect(page.locator('#rbt-reviews')).not.toHaveClass(/active/);
});

for (const signedIn of [false, true]) {
  test('review eligibility is server-owned: ' + (signedIn ? 'unreceived purchase' : 'guest'), async ({ page }) => {
    await setup(page, { signedIn, eligible: false }); await page.locator('#rbt-reviews-tab').click();
    const reviews = page.getByRole('region', { name: 'Product reviews', exact: true });
    await expect(reviews.getByRole('button', { name: 'Write a review', exact: true })).toHaveCount(0);
    await expect(reviews).toContainText(signedIn ? 'Only customers who purchased and received' : 'Sign in');
  });
}

test('rejected review feedback prefills only the author draft and edits carry its version', async ({ page }) => {
  const { submissions } = await setup(page, { own: { rating: 2, title: 'Original title', comment: 'Original comment', status: 3, reason: 'Please clarify', version: 'saved-v1' } });
  await page.locator('#rbt-reviews-tab').click(); const reviews = page.getByRole('region', { name: 'Product reviews', exact: true });
  await expect(reviews).toContainText('Please clarify');
  await reviews.getByRole('button', { name: 'Edit your review', exact: true }).click();
  await expect(reviews.getByLabel('Title', { exact: true })).toHaveValue('Original title');
  await reviews.getByLabel('Your review', { exact: true }).fill('Clarified comment');
  await reviews.getByRole('button', { name: 'Submit review', exact: true }).click();
  await expect(reviews).toContainText('Pending approval'); expect(submissions[0].version).toBe('saved-v1');
});

test('failed review submission preserves the draft and can be retried', async ({ page }) => {
  await setup(page); await page.route('**/api/ecommerce/products/10/reviews', r => r.request().method() === 'POST' ?
    r.fulfill({ status: 409, json: { message: 'Review was updated. Reload before saving your changes.' } }) : r.fallback());
  await page.locator('#rbt-reviews-tab').click(); const reviews = page.getByRole('region', { name: 'Product reviews', exact: true });
  await reviews.getByRole('button', { name: 'Write a review', exact: true }).click();
  await reviews.getByLabel('Title', { exact: true }).fill('Keep this title'); await reviews.getByLabel('Your review', { exact: true }).fill('Keep this comment');
  await reviews.getByRole('button', { name: 'Submit review', exact: true }).click();
  await expect(reviews.getByRole('status')).toContainText('Review was updated.');
  await expect(reviews.getByLabel('Title', { exact: true })).toHaveValue('Keep this title');
  await expect(reviews.getByRole('button', { name: 'Submit review', exact: true })).toBeEnabled();
});
