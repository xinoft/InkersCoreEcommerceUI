import { expect, test } from '@playwright/test';
import { mockCart } from './mock-cart';

const products = Array.from({ length: 5 }, (_, index) => ({
  id: index + 1, name: 'Handloom cotton saree with decorative border ' + (index + 1),
  code: 'SKU-' + index, slug: 'saree-' + index, stockCount: 5, currentPrice: 1000,
  shortDescription: '', fullDescription: '', createdTime: '', lastUpdatedTime: '', categories: [], files: [],
}));

for (const width of [1440, 390]) {
  test('compact cart drawer keeps checkout accessible and items scrollable at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await page.route('**/api/ecommerce/categories', route => route.fulfill({ json: [] }));
    await page.route('**/api/ecommerce/homepage', route => route.fulfill({ json: { designId: 1, isCustomized: true, slides: [] } }));
    await mockCart(page, products, products.map(product => ({ id: product.id, quantity: 1 })));
    await page.goto('/home');
    await expect(page.locator('.rbt-preloader')).toBeHidden();
    await page.locator('header .rbt-mini-cart .rbt-cart-sidenav-activation').click();
    const drawer = page.locator('.rbt-cart-side-menu');
    await expect(drawer).toHaveClass(/side-menu-active/);
    await expect(drawer.locator('[data-cart-product-id]')).toHaveCount(5);
    await expect(drawer.locator('.minicart-quick-access-area,.minicart-inc-items-area,.note-popup,.shipping-popup')).toHaveCount(0);
    const footer = drawer.locator('.rbt-minicart-footer');
    const checkout = footer.getByRole('link', { name: 'Checkout' });
    await expect(checkout).toBeInViewport();
    await expect(footer.getByRole('button', { name: 'Share Cart' })).toHaveCount(0);
    await expect(footer.getByRole('link', { name: 'View Cart' })).toBeVisible();
    expect((await drawer.getByRole('button', {name:'Clear cart'}).boundingBox())!.height).toBeLessThanOrEqual(32);
    const checkoutBox = (await checkout.boundingBox())!;
    const labelBox = (await checkout.locator('.btn-text').boundingBox())!;
    expect(Math.abs(checkoutBox.y + checkoutBox.height/2 - labelBox.y - labelBox.height/2)).toBeLessThanOrEqual(1);
    const thumbnail = drawer.locator('.compact-cart-list .thumbnail').first();
    expect((await thumbnail.boundingBox())!.width).toBeLessThanOrEqual(72);
    const list = drawer.locator('nav.side-nav');
    expect(await list.evaluate(element => element.scrollHeight > element.clientHeight)).toBe(true);
    await expect(footer.getByRole('textbox', { name: 'Coupon code' })).toBeVisible();
    await drawer.getByRole('button', { name: 'Increase quantity of ' + products[0].name }).click();
    await expect(drawer.getByRole('spinbutton', { name: 'Quantity of ' + products[0].name })).toHaveValue('2');
    await drawer.getByRole('button', { name: 'Remove ' + products[4].name }).click();
    await expect(drawer.locator('[data-cart-product-id]')).toHaveCount(4);
    await expect(checkout).toBeInViewport();
  });
}
