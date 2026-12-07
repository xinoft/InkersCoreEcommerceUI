import { mockCart } from './mock-cart';
import { test, expect } from '@playwright/test';
const categories = [{id:1,parentId:null,name:'Fashion',uniqueKey:'fashion',sortOrder:0,children:[
 {id:2,parentId:1,name:'Women',uniqueKey:'women',sortOrder:0,children:[
  {id:3,parentId:2,name:'Dresses',uniqueKey:'dresses',sortOrder:0,children:[]}
 ]}
]}];

for (const mobile of [false, true]) {
 test('public categories: ' + (mobile ? 'mobile nested navigation' : 'desktop dropdown and keyboard navigation'), async ({page}) => {
  if(mobile) await page.setViewportSize({width:390,height:844});
  let requests=0;
  await page.route('**/api/ecommerce/categories', async route => {
   requests++; expect(route.request().headers()['authorization']).toBeUndefined();
   await route.fulfill({json:categories});
  });
  await page.goto('/home');
  await expect(page.locator('[data-storefront-ready]')).toHaveCount(1);
  await expect(page.locator('.rbt-preloader')).toBeHidden();
  if(mobile) await page.locator('.hamberger-button:visible').first().click();
  else await page.getByRole('button',{name:'Shop by Categories'}).click();
  const nav = page.locator(mobile ? '.popup-mobile-menu app-category-navigation' : '#header-categories app-category-navigation');
  if(mobile) {
   const drawer=page.locator('.popup-mobile-menu');
   await expect(nav).toHaveCount(1);
   await expect(drawer.locator('input[type="search"], [role="tablist"]')).toHaveCount(0);
   await expect(drawer.getByRole('link',{name:'All Products',exact:true})).toBeVisible();
  }
  const rootToggle=nav.getByRole('button',{name:'Subcategories of Fashion'});
  await rootToggle.click();
  if(!mobile) {
   await expect(rootToggle).toHaveAttribute('aria-expanded','true');
   await rootToggle.focus();await page.keyboard.press('Escape');
   await expect(rootToggle).toHaveAttribute('aria-expanded','false');
   await page.keyboard.press('Enter');
  }
  await expect(rootToggle).toHaveAttribute('aria-expanded','true');
  await nav.getByRole('button',{name:'Subcategories of Women'}).click();
  await nav.getByRole('link',{name:'Dresses',exact:true}).click();
  await expect(page).toHaveURL('http://127.0.0.1:4302/products?categoryId=3');
  await expect(page.locator('[data-storefront-ready]')).toHaveCount(1);
  expect(requests).toBe(1);
  await expect(page.locator('.popup-mobile-menu')).not.toHaveClass(/active/);
  if(mobile) expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
 });
}

test('failed category request offers retry and handles empty data',async({page})=>{
 let attempts=0;
 await page.route('**/api/ecommerce/categories',route=> ++attempts === 1
  ? route.fulfill({status:503,body:'Unavailable'}) : route.fulfill({json:[]}));
 await page.goto('/products');
 await expect(page.locator('.rbt-preloader')).toBeHidden();
 await page.getByRole('button',{name:'Shop by Categories'}).click();
 const nav=page.locator('#header-categories app-category-navigation');
 await expect(nav).toContainText('Categories unavailable');
 await nav.getByRole('button',{name:'Retry'}).click();
 await expect(nav).toContainText('No categories available');
 await expect(nav.getByRole('link',{name:'All Products'})).toHaveAttribute('href','/products');
 expect(attempts).toBe(2);
});

test('single-row header opens the full category list and keeps the live actions', async ({ page }) => {
  await page.route('**/api/ecommerce/categories', route => route.fulfill({ json: categories }));
  await page.route('**/api/ecommerce/homepage', route => route.fulfill({ json: { designId: 1, isCustomized: false, slides: [] } }));
  await page.goto('/home');
  await expect(page.locator('[data-storefront-ready]')).toHaveCount(1);
  await expect(page.locator('.rbt-preloader')).toBeHidden();
  const header = page.locator('header.rbt-header-9');
  const trigger = header.getByRole('button', { name: 'Shop by Categories' });
  await expect(header).toHaveCount(1);
  await expect(header.locator('app-category-navigation')).toHaveCount(0);
  await expect(header.getByRole('link', {name:'Fashion',exact:true})).toHaveCount(0);
  await expect(header.locator('.rbt-quick-access').getByRole('button',{name:'Search',exact:true})).toBeVisible();
  for (const label of ['Profile', 'Compare products', 'Wishlist', 'Cart']) {
    await expect(header.locator('.rbt-quick-access').getByRole('link', { name: label, exact: true })).toBeVisible();
  }
  await trigger.click();
  const panel = header.locator('#header-categories');
  await expect(panel).toBeVisible();
  await expect(panel.locator('.mainmenu > li').last().getByRole('link',{name:'All Products'})).toHaveAttribute('href','/products');
  const allProducts = panel.getByRole('link', { name: 'All Products', exact: true });
  await expect(allProducts.locator('i, svg')).toHaveCount(0);
  expect(await allProducts.evaluate(link => ['::before', '::after'].every(pseudo => {
    const style = getComputedStyle(link, pseudo);
    return style.display === 'none' || style.content === 'none' || style.content === 'normal';
  }))).toBe(true);
  await panel.getByRole('button', { name: 'Subcategories of Fashion' }).click();
  await panel.getByRole('button', { name: 'Subcategories of Women' }).click();
  await panel.getByRole('link', { name: 'Dresses' }).click();
  await expect(page).toHaveURL(/\/products\?categoryId=3$/);
  await expect(panel).toHaveCount(0);
  await expect(page.locator('header.rbt-header-9')).toHaveCount(1);
  await expect(page.locator('[data-storefront-ready]')).toHaveCount(1);
  await expect(page.locator('.rbt-preloader')).toBeHidden();
  await header.locator('.search-trigger-active').click();
  await expect(header.locator('.rbt-search-dropdown')).toHaveClass(/active/);
  await header.locator('.common-close_search_dropdown').click({ position: { x: 5, y: 5 } });
  await expect(header.locator('.rbt-search-dropdown')).not.toHaveClass(/active/);
});


test.beforeEach(async ({page}) => { await mockCart(page, []); });
