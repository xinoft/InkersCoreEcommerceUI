import { expect, Locator, Page, test } from '@playwright/test';
import { mockCart } from './mock-cart';
import { readFileSync } from 'node:fs';

const products = Array.from({ length: 4 }, (_, index) => ({
  id: 700 + index, name: index === 1 ? 'S SET HANDLOOM COTTON EXTRA LONG PRODUCT NAME 2X2.80 Mtr' : `Cotton product ${index + 1}`,
  code: `SKU${index}`, slug: `cotton-${index}`, shortDescription: null, fullDescription: null,
  reviewsEnabled:true, reviewCount:index===0?2:0, averageRating:index===0?4.5:0,
  tags:index===0?[{id:4,name:'New',icon:''}]:[],
  price: index === 1 ? 10800 : 1500, currentPrice: index === 1 ? 8640 : 1500,
  stockCount: index === 3 ? 0 : 5, createdTime: '', lastUpdatedTime: '',
  categories: index % 2 ? [{ id: 7, name: 'Kerala Sarees', uniqueKey: 'kerala-sarees' }] : [],
  files: Array.from({ length: [1, 2, 0, 5][index] }, (_, image) => ({
    id: image + 1, name: `Image ${image + 1}`, contentType: 'image/webp', fileSize: 100, isDefault: image === 0,
    url: '/assets/images/product-img/fashion/product-new-01-a-1.webp'
  }))
}));

async function setup(page: Page) {
  await mockCart(page, products);
  await page.route('**/api/ecommerce/categories', route => route.fulfill({ json: [] }));
  await page.route('**/api/ecommerce/products/*', route => route.fulfill({ json: products[0] }));
  const cards = { isEnabled: true, isCustomized: true, heading: 'Featured items', description: null, items: products };
  await page.route('**/api/ecommerce/homepage', route => route.fulfill({ json: {
    designId: 1, isCustomized: true, carouselEnabled: false, slides: [], headingStripEnabled: false, headingItems: [],
    collection: { isEnabled: false, isCustomized: true, items: [] }, banners: { isEnabled: false, isCustomized: true, items: [] },
    recommendations: cards, clearance: { ...cards, endsAt: new Date(Date.now() + 172800000).toISOString() },
    weeklyItem: { isEnabled: false, isCustomized: true, product: null },
    lookbook: { isEnabled: true, isCustomized: true, heading: 'Lookbook', imageUrl: products[0].files[0].url,
      points: products.map((product, index) => ({ id: `point-${index}`, productId: product.id, x: 20 + index * 15, y: 50 })), products },
    topSelling: { isEnabled: true, isCustomized: true, heading: 'Top Selling Items', tabs: [{ period: 'week', items: products }] }
  }}));
  await page.goto('/home');
  await expect(page.locator('[data-storefront-ready]')).toHaveCount(1);
}

/** Verifies the card action row is inside both the card and any enclosing horizontal scroll track. */
async function assertCardLayout(section: Locator) {
  await expect(section.locator('article.homepage-product-card')).toHaveCount(4);
  const metrics = await section.locator('article.homepage-product-card').evaluateAll(cards => cards.map(card => {
    const title = card.querySelector('.rbt-card-title')!.getBoundingClientRect();
    const bounds = card.getBoundingClientRect();
    const actions = card.querySelector('.recommended-actions')!;
    const buttons = Array.from(actions.querySelectorAll('app-add-to-cart button')).map(button => {
      const rect = button.getBoundingClientRect();
      return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right, height: rect.height,
        radius: parseFloat(getComputedStyle(button).borderRadius) };
    });
    const track = card.closest('.recommendation-track, .lookbook-track')?.getBoundingClientRect();
    const image = card.querySelector('.recommendation-image')!.getBoundingClientRect();
    const quickActions = Array.from(card.querySelectorAll('.recommended-quick-actions i')).map(icon => {
      const rect = icon.getBoundingClientRect();
      return { top:rect.top, bottom:rect.bottom, left:rect.left, right:rect.right, width:rect.width, height:rect.height };
    });
    return { top: bounds.top, bottom: bounds.bottom, left: bounds.left, right: bounds.right, titleTop: title.top,
      actionTop: actions.getBoundingClientRect().top, buttons, trackBottom: track?.bottom ?? bounds.bottom,
      quickActions, image:{top:image.top,bottom:image.bottom,left:image.left,right:image.right} };
  }));
  for (const card of metrics) {
    expect(card.buttons).toHaveLength(1);
    for (const button of card.buttons) {
      expect(button.height).toBeGreaterThanOrEqual(39);
      expect(button.radius).toBeGreaterThan(15);
      // Desktop purchase rows are intentionally clipped until the theme's body slides up.
      if (section.page().viewportSize()!.width < 992) expect(button.bottom).toBeLessThanOrEqual(Math.min(card.bottom, card.trackBottom) + 2);
      expect(button.left).toBeGreaterThanOrEqual(card.left - 2);
      expect(button.right).toBeLessThanOrEqual(card.right + 2);
    }
    expect(card.quickActions).toHaveLength(2);
    for (const icon of card.quickActions) {
      expect(Math.abs(icon.width-icon.height)).toBeLessThan(1);
      expect(icon.width).toBeGreaterThanOrEqual(30);
      expect(icon.top).toBeGreaterThanOrEqual(card.image.top);
      expect(icon.bottom).toBeLessThanOrEqual(card.image.bottom+4);
      if (section.page().viewportSize()!.width < 992) expect(icon.right).toBeLessThanOrEqual(card.image.right+2);
    }
    expect(card.quickActions[0].bottom).toBeLessThanOrEqual(card.quickActions[1].top+1);
  }
}

for (const width of [1440, 768, 390]) test(`homepage cards follow template flow and responsive purchase behavior at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 1000 });
  await setup(page);
  for (const name of ['recommendations', 'clearance', 'lookbook', 'top-selling']) {
    const section = page.locator(`[data-homepage-${name}]`);
    await expect(section).toBeVisible();
    await assertCardLayout(section);
    await expect(section.locator('article').first().locator('.rating-summary')).toHaveAttribute('title','4.5 out of 5 stars · 2 reviews');
    await expect(section.locator('article').nth(1).locator('.rating-summary')).toHaveAttribute('title','No reviews yet');
    await expect(section.locator('article').first().locator('.assigned-product-badges')).toHaveText('New');
    await expect(section.locator('article').nth(1).locator('.assigned-product-badges')).toHaveCount(0);
    const longName=section.locator('article').nth(1).locator('.rbt-card-title a');
    await expect(longName).toHaveAttribute('title',products[1].name);
    await expect(longName).toHaveCSS('text-overflow','ellipsis');
    await expect(longName).toHaveCSS('white-space','nowrap');
    expect(await longName.evaluate(element=>element.scrollWidth>element.clientWidth)).toBeTruthy();
    const gaps=await section.locator('article').first().evaluate(card=>{
      const title=card.querySelector('.rbt-card-title')!.getBoundingClientRect();
      const price=card.querySelector('.recommended-pricing')!.getBoundingClientRect();
      const rating=card.querySelector('.recommended-rating')!.getBoundingClientRect();
      return {nameToPrice:price.top-title.bottom,priceToRating:rating.top-price.bottom};
    });
    expect(gaps.nameToPrice).toBeLessThanOrEqual(4.1);
    expect(gaps.priceToRating).toBeLessThanOrEqual(4.1);
  }
  const first = page.locator('[data-homepage-recommendations] article').first();
  const purchase = first.locator('app-add-to-cart button');
  if (width >= 992) expect(await purchase.evaluate(button=>button.getBoundingClientRect().top >= button.closest('article')!.getBoundingClientRect().bottom-2)).toBeTruthy();
  else await expect(purchase).toBeVisible();
  await expect(page.locator('[data-homepage-recommendations] .recommendation-track')).toHaveCSS('scrollbar-width','none');
  const titleOffset = () => first.evaluate(card => card.querySelector('.rbt-card-title')!.getBoundingClientRect().top - card.getBoundingClientRect().top);
  const before = await titleOffset();
  await first.locator('.recommendation-image').hover();
  await expect(purchase).toBeVisible();
  if (width >= 992) await expect.poll(async()=>before-await titleOffset()).toBeGreaterThan(50);
  else expect(Math.abs(await titleOffset() - before)).toBeLessThan(1);
  expect(await purchase.evaluate(button=>button.getBoundingClientRect().bottom <= button.closest('article')!.getBoundingClientRect().bottom+2)).toBeTruthy();
  await expect(first.getByRole('button', { name: 'Compare', exact: true })).toBeVisible();
  await expect(first.locator('.recommended-quick-actions .fa-eye')).toHaveCount(1);
  await expect(first.locator('.recommendation-image .recommended-wishlist .fa-heart')).toHaveCount(1);
  await expect(first.locator('.recommended-quick-actions .fa-scale-balanced')).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy();
  await page.locator('[data-homepage-recommendations]').screenshot({path:`test-results/homepage-card-layout-${width}.png`,animations:'disabled'});
  if (width === 1440) await page.locator('[data-homepage-lookbook]').screenshot({path:'test-results/homepage-lookbook-card-layout.png',animations:'disabled'});
  await first.locator('.recommendation-image').hover();
  await first.getByRole('button', { name: 'Compare', exact: true }).click();
  await expect(first.getByRole('button', { name: 'Compared', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('region', { name: 'Comparison selection', exact: true })).toBeVisible();
});

test('curved panel and icons retain original template styles and hover animation',async({page,context})=>{
 await setup(page);
 const live=page.locator('[data-homepage-recommendations] article').first();
 const source=readFileSync('../Template/dest/home-fashion.html','utf8');
 const original=await page.evaluate(html=>{
  const doc=new DOMParser().parseFromString(html,'text/html');
  const card=doc.querySelector('#rbt-product-block-01 .rbt-product-card-style-2')!;
  card.querySelectorAll('.rbt-scroll-trigger').forEach(node=>node.classList.remove('rbt-scroll-trigger'));
  card.classList.remove('rbt-scroll-trigger');return card.outerHTML;
 },source);
 const reference=await context.newPage();
 const size=await live.boundingBox();
 await reference.route('**/__template-card-reference',route=>route.fulfill({contentType:'text/html',body:`<base href="http://127.0.0.1:4302/"><link rel="stylesheet" href="assets/css/vendor/bootstrap.min.css"><link rel="stylesheet" href="assets/css/plugins/fontawesome-all.min.css"><link rel="stylesheet" href="assets/css/style.min.css"><div class="rbt-component-area rbt-bg-color-gray-light" style="padding:80px;width:${size!.width+160}px"><div style="width:${size!.width}px">${original}</div></div>`}));
 await reference.goto('http://127.0.0.1:4302/__template-card-reference');
 await reference.evaluate(()=>document.fonts.ready);
 const template=reference.locator('.rbt-product-card-style-2');
 await expect(template.locator('.rbt-prd-img')).toBeVisible();
 await template.hover();await live.hover();
 await expect(live.locator('.rbt-right-corner-portion')).toHaveCSS('opacity','1');
 await expect(template.locator('.rbt-right-corner-portion')).toHaveCSS('opacity','1');
 const panelStyles=(card:Locator)=>card.evaluate(element=>{
  const panel=element.querySelector('.rbt-corner-portion-wrapper')!;
  const icon=panel.querySelector('i')!;
  const style=getComputedStyle(panel),image=getComputedStyle(icon);
  return {padding:style.padding,radius:style.borderRadius,background:style.backgroundColor,
   curve:getComputedStyle(panel,'::after').boxShadow,width:image.width,height:image.height,color:image.color,iconBackground:image.backgroundColor};
 });
 expect(await panelStyles(live)).toEqual(await panelStyles(template));
 await template.screenshot({path:'test-results/original-template-card-hover.png',animations:'disabled'});
 await live.screenshot({path:'test-results/live-template-card-hover.png',animations:'disabled'});
 await reference.close();
});
