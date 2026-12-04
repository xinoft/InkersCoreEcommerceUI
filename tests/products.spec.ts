import { mockCart } from './mock-cart';
import { test, expect } from '@playwright/test';
const categories = [{ id: 1, name: 'Clothing', children: [{ id: 2, name: 'Shirts', children: [] }] }, { id: 3, name: 'Other', children: [] }];
const product = (id:number, name:string, categoryId:number) => ({ id,name,code:'CODE-'+id,slug:'product-'+id,
 shortDescription:'Short description '+id,fullDescription:'<p>Full description '+id+'</p>',stockCount: id===1?5:0,
 createdTime:'2026-09-01T00:00:00Z',lastUpdatedTime:'2026-09-20T00:00:00Z',files:[],categories:[{id:categoryId,name:categoryId===1?'Clothing':'Shirts',uniqueKey:'category'}] });
const products=[
 {...product(1,'Parent product',1),tags:[{id:4,name:'New',icon:''},{id:2,name:'Best Sellers',icon:''}]},
 {...product(2,'Child product',2),tags:[]}
];

for(const mobile of [false,true]) {
 test('live product component selection and fields: '+(mobile?'mobile':'desktop'),async({page})=>{
  if(mobile) await page.setViewportSize({width:390,height:844});
  await page.route('**/api/ecommerce/categories',route=>route.fulfill({json:categories}));
  await page.route('**/api/ecommerce/stock-warning',route=>route.fulfill({json:{isEnabled:true}}));
  await page.route('**/api/ecommerce/products*',route=>{
   expect(route.request().headers()['authorization']).toBeUndefined();
   const categoryId=Number(new URL(route.request().url()).searchParams.get('categoryId'))||null;
   const items=categoryId===2?[products[1]]:categoryId===3?[]:products;
   return route.fulfill({json:{categoryId,categoryName:categoryId===1?'Clothing':categoryId===2?'Shirts':categoryId===3?'Other':null,totalCount:items.length,items}});
  });
  await page.goto('/products?categoryId=1');
  await expect(page.locator('.rbt-preloader')).toBeHidden();
  const catalog=page.locator('app-product-catalog');
  await expect(catalog.locator('[data-product-id]')).toHaveCount(2);
  await expect(catalog).toContainText('including subcategories');
  await expect(catalog).toContainText('CODE-1');
  await expect(catalog.locator('.stock-warning-badge.low')).toHaveText('5 stocks left');
  await expect(catalog).toContainText('Out of stock');
  const card=catalog.locator('[data-product-id="1"]');
  await expect(card.locator('.catalog-title a')).toHaveAttribute('title','Parent product');
  expect(await card.locator('.catalog-title a').evaluate(element => getComputedStyle(element).textOverflow)).toBe('ellipsis');
  await expect(card.locator('.rbt-product-badge')).toHaveCount(2);
  await expect(card.locator('.rbt-product-badge')).toHaveText(['New','Best Sellers']);
  await expect(catalog.locator('[data-product-id="2"] .rbt-product-badge')).toHaveCount(0);
  await expect(card.locator('.listing-overlay-actions .fa-magnifying-glass-plus')).toHaveCount(1);
  await expect(card.locator('.listing-overlay-actions .fa-heart')).toHaveCount(1);
  await expect(card.locator('.price-text')).toBeVisible();
  await expect(card.locator('.rbt-card-rating')).toBeVisible();
  await card.hover();
  await card.locator('.rbt-show-more-btn').click();
  await expect(card.locator('.rbt-show-more-btn')).toHaveText('Show Less');
  await card.locator('.listing-compare-link button').click();
  await expect(card.locator('.listing-compare-link button')).toHaveClass(/added-compare/);
  await card.locator('.rbt-cart-sidenav-activation').click();
  await expect(page.locator('.rbt-cart-side-menu')).toHaveClass(/side-menu-active/);
  await page.locator('.rbt-cart-side-menu .minicart-close-button').click();
  await card.locator('summary').click();
  await expect(catalog.locator('[data-product-id="1"]')).toContainText('Full description 1');
  await expect(catalog.locator('[data-product-id="1"]')).toContainText('product-1');
  if(mobile) await catalog.getByRole('link',{name:'Show Filter',exact:true}).click();
  const filters = mobile ? catalog.locator('.rbt-filter-offcanvas-area') : catalog.locator('aside').first();
  if(mobile) await filters.locator('a[href="#mobile-rbt-collapse-3"]').click();
  await filters.getByText('Shirts',{exact:true}).click();
  await expect(page).toHaveURL(/categoryId=2$/);
  await expect(catalog.locator('[data-product-id]')).toHaveCount(1);
  await expect(catalog.locator('[data-product-id="1"]')).toHaveCount(0);
  await filters.getByText('Other',{exact:true}).click();
  await expect(catalog).toContainText('No products found in this category or its subcategories');
  await filters.getByText('All Products',{exact:true}).click();
  if(mobile) await filters.locator('.rbt-sidebar-close-btn').click();
  await expect(page).toHaveURL(/\/products$/);
  await expect(catalog.locator('[data-product-id]')).toHaveCount(2);
  if(mobile) expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
 });
}

test('product listing has recoverable errors and rejects invalid categories',async({page})=>{
 await page.route('**/api/ecommerce/categories',route=>route.fulfill({json:categories}));
 let calls=0;
 await page.route('**/api/ecommerce/products*',route=>++calls===1?route.fulfill({status:503}):route.fulfill({json:{categoryId:1,categoryName:'Clothing',totalCount:0,items:[]}}));
 await page.goto('/products?categoryId=1');
 const catalog=page.locator('app-product-catalog');
 await expect(catalog).toContainText('Products could not be loaded');
 await catalog.getByRole('button',{name:'Retry products'}).click();
 await expect(catalog).toContainText('No products found');
 await page.goto('/products?categoryId=invalid');
 await expect(catalog).toContainText('This category link is invalid');
 expect(calls).toBe(2);
});

test('catalog cards show assigned tags and original template quick actions',async({page})=>{
 await page.route('**/api/ecommerce/categories',route=>route.fulfill({json:categories}));
 await page.route('**/api/ecommerce/products*',route=>route.fulfill({json:{categoryId:null,categoryName:null,totalCount:products.length,items:products}}));
 await page.goto('/products');
 const tagged=page.locator('[data-product-id="1"]');
 const untagged=page.locator('[data-product-id="2"]');
 await expect(tagged.locator('.assigned-product-badges .rbt-product-badge')).toHaveText(['New','Best Sellers']);
 await expect(untagged.locator('.assigned-product-badges')).toHaveCount(0);
 const actions=tagged.locator('.listing-overlay-actions');
 await expect(actions.getByRole('button',{name:'Quick view',exact:true})).toBeVisible();
 await expect(actions.getByRole('button',{name:'Add to wishlist',exact:true})).toBeVisible();
 await expect(actions.locator('i').first()).toHaveCSS('background-color','rgb(255, 255, 255)');
 await expect(tagged.locator('.listing-compare-link button')).toHaveText('Add To Compare');
});

test.beforeEach(async ({page}) => { await mockCart(page, products); });

for (const viewportHeight of [700, 1800]) {
  test(`desktop catalogue keeps the sidebar visible while products scroll (${viewportHeight}px high)`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: viewportHeight });
    await page.route('**/api/ecommerce/categories', route => route.fulfill({ json: categories }));
    const items = Array.from({ length: 20 }, (_, index) => product(index + 1, `Product ${index + 1}`, 1));
    await page.route('**/api/ecommerce/products*', route => route.fulfill({ json: { items, totalCount: items.length, page: 1, pageSize: 20 } }));
    await page.goto('/products');
    await expect(page.locator('app-product-catalog [data-product-id]')).toHaveCount(20);
    const sidebar = page.locator('.catalog-sticky-sidebar');
    await expect(sidebar).toBeVisible();
    await expect.poll(() => sidebar.evaluate(element => element.style.getPropertyValue('--catalog-sidebar-height'))).not.toBe('');

    const initial = await sidebar.evaluate(element => {
      const bounds = element.getBoundingClientRect();
      return { start: bounds.top + window.scrollY, height: bounds.height, offset: Math.min(96, window.innerHeight - bounds.height - 16) };
    });
    const firstProduct = page.locator('app-product-catalog [data-product-id]').first();
    const scrollAndMeasure = async (distance: number) => {
      await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), initial.start - initial.offset + distance);
      return { sidebar: (await sidebar.boundingBox())!.y, product: (await firstProduct.boundingBox())!.y };
    };
    const first = await scrollAndMeasure(30);
    const later = await scrollAndMeasure(150);
    expect(Math.abs(first.sidebar - initial.offset)).toBeLessThan(3);
    expect(Math.abs(later.sidebar - first.sidebar)).toBeLessThan(3);
    expect(first.product - later.product).toBeGreaterThan(100);

    const row = page.locator('.catalog-scroll-layout');
    const footerBoundary = await row.evaluate(element => element.getBoundingClientRect().bottom + window.scrollY);
    await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), footerBoundary - 30);
    expect((await sidebar.boundingBox())!.y + initial.height).toBeLessThanOrEqual((await row.boundingBox())!.y + (await row.boundingBox())!.height + 2);
  });
}

test('mobile catalogue keeps the desktop sticky sidebar hidden', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/api/ecommerce/categories', route => route.fulfill({ json: categories }));
  await page.route('**/api/ecommerce/products*', route => route.fulfill({ json: { items: products, totalCount: products.length } }));
  await page.goto('/products');
  await expect(page.locator('.catalog-sticky-sidebar')).toBeHidden();
  await expect(page.getByRole('link', { name: 'Show Filter', exact: true })).toBeVisible();
});
