import { expect, test, Locator } from '@playwright/test';
import { mockCart } from './mock-cart';

/** Visibility checks include opacity, because Playwright's isVisible alone accepts transparent elements. */
async function fullyVisible(section: Locator) {
  await expect(section.getByRole('heading', {name:'Categories Your May Interested'})).toHaveCSS('opacity','1');
  await expect(section.locator('.rbt-cat-box')).toHaveCount(8);
  expect(await section.locator('.rbt-cat-box, .rbt-image-portion').evaluateAll(elements =>
    elements.every(element => Number(getComputedStyle(element).opacity) === 1))).toBe(true);
}

for (const width of [1440,390]) {
  test('category collection remains visible through rapid scrolling and late hero load at '+width,async({page})=>{
    await page.setViewportSize({width,height:900});
    await mockCart(page);
    await page.route('**/api/ecommerce/categories',route=>route.fulfill({json:[]}));
    let release!:()=>void;
    const gate=new Promise<void>(resolve=>release=resolve);
    await page.route('**/api/ecommerce/homepage',async route=>{
      await gate;
      await route.fulfill({json:{designId:1,isCustomized:true,carouselEnabled:false,slides:[],hero:{isEnabled:true,autoplaySeconds:0,slides:[
        {id:'hero',imageUrl:'/assets/images/product-banner/product-banner-lg-a1.webp',url:'/products'}
      ]}}});
    });
    await page.goto('/home');
    await expect(page.locator('[data-storefront-ready]')).toHaveCount(1);
    const section=page.locator('[data-template-collection]');
    // The heading and cards must already render, even before they enter the viewport.
    await fullyVisible(section);
    await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
    await section.evaluate(element=>element.scrollIntoView({block:'start'}));
    release();
    await expect(page.locator('app-homepage-hero .homepage-hero-carousel')).toBeVisible();
    await section.evaluate(element=>element.scrollIntoView({block:'center'}));
    await fullyVisible(section);
    await page.evaluate(()=>window.scrollTo(0,0));
    await section.evaluate(element=>element.scrollIntoView({block:'start'}));
    await fullyVisible(section);
  });
}
