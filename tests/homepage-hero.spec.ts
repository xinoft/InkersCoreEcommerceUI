import { test, expect } from '@playwright/test';
import { mockCart } from './mock-cart';

const slides = [1, 2, 3].map(index => ({
  id: 'hero-' + index, imageUrl: '/assets/images/product-banner/product-banner-lg-a' + index + '.webp',
  smallHeading: 'Exclusive Offer', largeHeading: 'Discover the collection ' + index, subtitle: 'New styles',
  priceLabel: 'Starting From', priceText: '₹999', badge: 'SAVE 20%', buttonText: 'Shop Now', url: '/products',
}));

test('one published image-only hero slide remains visible without arrows or autoplay', async ({ page }) => {
  await mockCart(page);
  await page.route('**/api/ecommerce/categories', route => route.fulfill({ json: [] }));
  const slide = {
    ...slides[0], smallHeading: null, largeHeading: null, subtitle: null, priceLabel: null,
    priceText: null, badge: null, buttonText: null, url: '/product-details?productId=137',
  };
  await page.route('**/api/ecommerce/homepage', route => route.fulfill({
    json: { designId: 1, isCustomized: true, slides: [], hero: { isEnabled: true, autoplaySeconds: 5, slides: [slide] } },
  }));
  await page.goto('/home');
  const hero = page.locator('app-homepage-hero');
  const slider = hero.locator('.homepage-hero-carousel');
  await expect(slider).toBeVisible();
  await expect(hero.locator('img')).toBeVisible();
  await expect(hero.getByRole('link', { name: 'Shop Now' })).toHaveAttribute('href', slide.url);
  await expect(hero.locator('.rbt-swiper-arrow')).toHaveCount(0);
  expect(await slider.evaluate((element: any) => element.swiper.params.autoplay.enabled)).toBe(false);
});

for (const width of [1440, 390]) {
  test('independent full-width hero renders and navigates at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await mockCart(page);
    await page.route('**/api/ecommerce/categories', route => route.fulfill({ json: [] }));
    await page.route('**/api/ecommerce/homepage', route => route.fulfill({
      json: { designId: 1, isCustomized: false, slides: [], hero: { isEnabled: true, autoplaySeconds: 0, slides } },
    }));
    await page.goto('/home');
    await expect(page.locator('[data-storefront-ready]')).toHaveCount(1);
    await expect(page.locator('.rbt-preloader')).toBeHidden();
    const hero = page.locator('app-homepage-hero');
    const slider = hero.locator('.homepage-hero-carousel');
    await expect.poll(() => slider.evaluate((element: any) => !!element.swiper)).toBe(true);
    expect(await slider.evaluate((element: any) => element.swiper.params.autoplay.enabled)).toBe(false);
    await expect(hero.locator('.swiper-slide-active')).toContainText('Discover the collection 1');
    await expect(hero.locator('.swiper-slide-active .rbt-btn')).toHaveAttribute('href', '/products');
    await expect(hero.locator('.swiper-slide-active')).toContainText('₹999');
    await hero.getByRole('button', { name: 'Next promotion' }).click();
    await expect.poll(() => slider.evaluate((element: any) => element.swiper.realIndex)).toBe(1);
    if (width >= 768) {
      await hero.locator('.swiper-pagination-bullet').first().click();
      await expect.poll(() => slider.evaluate((element: any) => element.swiper.realIndex)).toBe(0);
    }
    await expect(page.locator('.rbt-hero-banner-activation-2')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}

test('hero uses the saved timer and hides independently when disabled', async ({ page }) => {
  await mockCart(page);
  await page.route('**/api/ecommerce/categories', route => route.fulfill({ json: [] }));
  let enabled = true;
  await page.route('**/api/ecommerce/homepage', route => route.fulfill({
    json: { designId: 1, isCustomized: false, slides: [], hero: { isEnabled: enabled, autoplaySeconds: 2, slides } },
  }));
  await page.goto('/home');
  await expect(page.locator('[data-storefront-ready]')).toHaveCount(1);
  const slider = page.locator('.homepage-hero-carousel');
  await expect.poll(() => slider.evaluate((element: any) => element.swiper?.params.autoplay.delay)).toBe(2000);
  await expect.poll(() => slider.evaluate((element: any) => element.swiper.realIndex), { timeout: 6000 }).not.toBe(0);
  enabled = false;
  await page.reload();
  await expect(page.locator('[data-storefront-ready]')).toHaveCount(1);
  await expect(page.locator('app-homepage-hero')).toHaveCount(0);
  await expect(page.locator('.rbt-hero-banner-activation-2')).toBeVisible();
});
