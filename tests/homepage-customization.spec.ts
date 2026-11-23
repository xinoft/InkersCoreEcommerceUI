import { test,expect } from '@playwright/test';
import { mockCart } from './mock-cart';

test('late homepage configuration disposes the template slider before replacement',async({page})=>{
  await mockCart(page);await page.route('**/api/ecommerce/categories',r=>r.fulfill({json:[]}));
  let release!:()=>void;const gate=new Promise<void>(resolve=>release=resolve);
  await page.route('**/api/ecommerce/homepage',async r=>{
    await gate;await r.fulfill({json:{designId:1,isCustomized:true,slides:[{id:'saved',imageUrl:'/assets/images/product-img/fashion/product-transparent-01.webp',smallHeading:null,largeHeading:'Saved collection',url:'/products'}]}});
  });
  await page.goto('/home');await expect(page.locator('[data-storefront-ready]')).toHaveCount(1);
  const old=await page.locator('.rbt-hero-banner-activation-2').evaluateHandle((el:any)=>el.swiper);
  release();await expect(page.locator('.homepage-custom-carousel')).toBeVisible();
  await expect.poll(()=>old.evaluate((slider:any)=>slider.destroyed)).toBe(true);
  await expect.poll(()=>page.locator('.homepage-custom-carousel').evaluate((el:any)=>!!el.swiper)).toBe(true);
});

for(const width of [1440,768,390])test('saved homepage carousel follows the theme at '+width,async({page})=>{
  await page.setViewportSize({width,height:1000});
  await mockCart(page);
  await page.route('**/api/ecommerce/categories',r=>r.fulfill({json:[]}));
  const images=['product-transparent-01.webp','product-transparent-02.webp','product-transparent-03.webp','product-transparent-01.webp'];
  const slides=images.map((image,index)=>({id:'slide-'+index,imageUrl:'/assets/images/product-img/fashion/'+image,
    smallHeading:index===0?null:'Collection '+index,largeHeading:index===0?null:'Saved title '+index,
    url:index===0?'/products?categoryId=7':index===1?'/product-details?productId=8':'https://example.test/collection'}));
  await page.route('**/api/ecommerce/homepage',r=>r.fulfill({json:{designId:1,isCustomized:true,slides}}));
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/home');await expect(page.locator('[data-storefront-ready]')).toHaveCount(1);
  await expect(page.locator('.rbt-preloader')).toBeHidden();
  const carousel=page.locator('app-homepage-carousel');
  await expect(carousel.locator('[data-slide-id]:not(.swiper-slide-duplicate)')).toHaveCount(4);
  await expect(carousel.locator('[data-slide-id="slide-0"]:not(.swiper-slide-duplicate) .rbt-card-title-2')).toHaveCount(0);
  await expect(carousel.locator('[data-slide-id="slide-0"]:not(.swiper-slide-duplicate) .rbt-card-subtitle')).toHaveCount(0);
  await expect(carousel.locator('[data-slide-id="slide-0"]:not(.swiper-slide-duplicate) .rbt-btn')).toHaveAttribute('href','/products?categoryId=7');
  await expect(carousel.locator('[data-slide-id="slide-1"]:not(.swiper-slide-duplicate) .rbt-btn')).toHaveAttribute('href','/product-details?productId=8');
  await expect(carousel.locator('[data-slide-id="slide-2"]:not(.swiper-slide-duplicate) .rbt-btn')).toHaveAttribute('href','https://example.test/collection');
  const slider=carousel.locator('.homepage-custom-carousel');
  await expect.poll(()=>slider.evaluate((el:any)=>!!el.swiper)).toBe(true);
  await carousel.locator('.swiper-pagination-bullet').nth(1).click();
  await expect.poll(()=>slider.evaluate((el:any)=>el.swiper.realIndex)).toBe(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
  expect(errors).toEqual([]);
  await page.screenshot({path:`test-results/homepage-customized-${width}.png`});
});

test('explicit empty carousel hides only the hero section',async({page})=>{
  await mockCart(page);
  await page.route('**/api/ecommerce/categories',r=>r.fulfill({json:[]}));
  await page.route('**/api/ecommerce/homepage',r=>r.fulfill({json:{designId:1,isCustomized:true,slides:[]}}));
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/home');await expect(page.locator('[data-storefront-ready]')).toHaveCount(1);
  await expect(page.locator('.rbt-hero-banner-activation-2,.homepage-custom-carousel')).toHaveCount(0);
  await expect(page.getByText('Categories Your May Interested')).toBeVisible();
  expect(errors).toEqual([]);
});

test('failed configuration request retains original template carousel',async({page})=>{
  await mockCart(page);await page.route('**/api/ecommerce/categories',r=>r.fulfill({json:[]}));
  await page.route('**/api/ecommerce/homepage',r=>r.fulfill({status:503,json:{message:'Unavailable'}}));
  await page.goto('/home');await expect(page.locator('[data-storefront-ready]')).toHaveCount(1);
  await expect(page.locator('.rbt-hero-banner-activation-2')).toBeVisible();
  await expect(page.locator('app-homepage-carousel')).toHaveCount(0);
});
