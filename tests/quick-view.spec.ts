import { test, expect } from '@playwright/test';
import { mockCart } from './mock-cart';

for (const mobile of [false, true]) {
  test('quick view uses selected product and preserves theme content: ' + (mobile ? 'mobile' : 'desktop'), async ({ page }) => {
    if (mobile) await page.setViewportSize({ width: 390, height: 844 });
    await mockCart(page);
    const product = (id: number) => ({ id, name: 'Saved product ' + id, code: 'SKU-' + id, slug: 'saved-' + id,
      reviewsEnabled:true, reviewCount:id===1?2:0, averageRating:id===1?3.5:0,
      shortDescription: 'Real cotton description', fullDescription: '<p>Stored full description</p>', price: 100, currentPrice: 80,
      stockCount: id === 1 ? 7 : 0, colour: '#FF0000', size: 'S', unit: 'Piece', categories: [{id:1,name:'Cotton',uniqueKey:'cotton'}],
      customAttributes: [{attributeId:1,name:'RAM',valueId:1,value:'6 GB'}],
      variants: [{id:3,name:'Blue version',code:'SKU-3',colour:'#0000FF',size:'L',customAttributes:[{attributeId:1,name:'RAM',valueId:2,value:'8 GB'}]}],
      files: [{id:1,name:'Front',contentType:'image/webp',isDefault:true,url:'/assets/images/product-img/electronics/electronics-bg-trans-01-a-1.webp'},
        {id:2,name:'Back',contentType:'image/webp',isDefault:false,url:'/assets/images/product-img/electronics/electronics-bg-trans-01-a-2.webp'}] });
    await page.route('**/api/ecommerce/categories', r => r.fulfill({json:[{id:1,name:'Cotton',children:[]}]}));
    await page.route('**/api/ecommerce/product-tags', r => r.fulfill({json:[]}));
    await page.route('**/api/ecommerce/products*', r => r.fulfill({json:{items:[product(1),product(2)],totalCount:2}}));
    await page.route('**/api/ecommerce/products/*', r => r.fulfill({json:product(Number(r.request().url().split('/').pop()))}));
    await page.goto('/products');
    const open = async (id: number) => {
      const trigger = page.locator(`app-product-card [data-product-id="${id}"] [data-bs-target="#quickviewModal"]`);
      if (mobile) await trigger.dispatchEvent('click');
      else { await page.locator(`app-product-card [data-product-id="${id}"]`).hover(); await trigger.click(); }
    };
    await expect(page.locator('app-product-card')).toHaveCount(2);
    await expect(page.locator('[data-product-id="1"] .rating-count')).toHaveText('(2)');
    const unrated=page.locator('[data-product-id="2"] app-product-rating');
    await expect(unrated.locator('.rating-count')).toHaveText('(0)');
    await expect(unrated.locator('.rating-summary')).toHaveAttribute('title','No reviews yet');
    expect(await unrated.locator('.star-fill').evaluateAll(stars=>stars.map(star=>(star as HTMLElement).style.width))).toEqual(['0%','0%','0%','0%','0%']);
    await expect(page.locator('.rbt-preloader')).toBeHidden();
    await page.waitForFunction(() => !!(window as any).bootstrap?.Modal);
    await open(1);
    const modal = page.locator('#quickviewModal');
    await expect(modal).toBeVisible();
    await expect(modal.locator('.quick-title')).toHaveText('Saved product 1');
    await expect(modal).toContainText('SKU-1');
    await expect(modal).toContainText('₹80.00');
    await expect(modal).toContainText('SAVE 20%');
    await expect(modal).toContainText('7 IN STOCK');
    await expect(modal.getByLabel('Product rating',{exact:true})).toHaveAttribute('title','3.5 out of 5 stars · 2 reviews');
    await expect(modal).toContainText('RAM: 6 GB');
    await expect(modal).toContainText('20 people are viewing this');
    await expect(modal.locator('.quick-swatch')).toHaveCount(2);
    await expect(modal.locator('.quick-thumbnails button')).toHaveCount(2);
    await modal.getByRole('button',{name:'Next product image',exact:true}).click();
    await expect(modal.locator('.quick-main img')).toHaveAttribute('src', /a-2.webp/);
    await modal.getByRole('button',{name:'Next product image',exact:true}).click();
    await expect(modal.locator('.quick-main img')).toHaveAttribute('src', /a-1.webp/);
    await modal.getByRole('button',{name:'Previous product image',exact:true}).click();
    await expect(modal.locator('.quick-image-count')).toHaveText('2 / 2');
    await modal.locator('.quick-main').press('ArrowRight');
    await expect(modal.locator('.quick-main img')).toHaveAttribute('src', /a-1.webp/);
    await modal.locator('.quick-thumbnails button').nth(1).click();
    await expect(modal.locator('.quick-main img')).toHaveAttribute('src', /a-2.webp/);
    const overflow = await modal.locator('.live-quick-view').evaluate(el => el.scrollWidth > el.clientWidth + 1);
    expect(overflow).toBe(false);
    await page.screenshot({path:mobile?'test-results/quick-view-mobile.png':'test-results/quick-view-desktop.png'});
    await modal.getByRole('button', {name:'Close',exact:true}).click();
    await expect(modal).toBeHidden();
    await open(2);
    await expect(modal.locator('.quick-title')).toHaveText('Saved product 2');
    await expect(modal).toContainText('OUT OF STOCK');
    await expect(modal.getByLabel('Product rating',{exact:true})).toHaveAttribute('title','No reviews yet');
    await expect(modal.locator('.rating-count')).toHaveText('(0)');
    await expect(modal.getByRole('button',{name:'Out of stock'})).toBeDisabled();
  });
}
