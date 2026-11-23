import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { mockCart } from './mock-cart';

for (const width of [1440, 768, 390]) {
  test('homepage matches source content and renders without UI errors at ' + width, async ({page, context}) => {
    test.setTimeout(120000);
    await page.setViewportSize({width,height:1000});
    await mockCart(page);
    await page.route('**/api/ecommerce/homepage',r=>r.fulfill({json:{designId:1,isCustomized:false,slides:[]}}));
    await page.route('**/api/ecommerce/categories', r => r.fulfill({json:[]}));
    await page.route('**/api/ecommerce/products*', r => r.fulfill({json:{items:[],totalCount:0}}));
    const errors:string[]=[];
    page.on('pageerror', error => errors.push(error.message));
    const reference=await context.newPage();
    await reference.setViewportSize({width,height:1000});
    await reference.route(/https:\/\/(www\.youtube\.com|www\.google\.com)\//,r=>r.fulfill({body:'',contentType:'text/html'}));
    for (const target of [reference,page]) await target.route(/^https:\/\//, r => r.fulfill({body:'',contentType:'text/css'}));
    await reference.goto('http://127.0.0.1:4301/home-fashion.html', {waitUntil:'domcontentloaded'});
    await page.goto('/home');
    await expect(page.locator('[data-storefront-ready]')).toHaveCount(1);
    await expect(page.locator('.rbt-preloader')).toBeHidden();
    for(const target of [reference,page]) {
      await target.evaluate(()=>document.fonts.ready);
      const height=await target.evaluate(()=>document.body.scrollHeight);
      for(let y=0;y<height;y+=800){await target.evaluate(y=>window.scrollTo(0,y),y);await target.waitForTimeout(60);}
      await target.evaluate(()=>{document.querySelectorAll('.swiper-initialized').forEach((el:any)=>{el.swiper?.autoplay?.stop();el.swiper?.slideToLoop(0,0);});window.scrollTo(0,0);});
      await target.waitForTimeout(1200);
    }
    const mainImages=async(target:typeof page)=>target.locator('.rbt-component-area img').evaluateAll(images=>images.map(img=>img.getAttribute('src')).sort());
    expect(await mainImages(page)).toEqual(await mainImages(reference));
    expect(await page.locator('.rbt-component-area').count()).toBe(await reference.locator('.rbt-component-area').count());
    const widths=async(target:typeof page)=>target.locator('.rbt-component-area').evaluateAll(sections=>sections.map(section=>section.getBoundingClientRect().width));
    const actualWidths=await widths(page), sourceWidths=await widths(reference);
    actualWidths.forEach((value,index)=>expect(Math.abs(value-sourceWidths[index])).toBeLessThanOrEqual(1));
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    const broken=await page.locator('img').evaluateAll(images=>images.filter(img=>img.complete&&!img.naturalWidth).map(img=>img.getAttribute('src')));
    expect(broken).toEqual([]);
    expect(errors).toEqual([]);
    await expect(page.locator('header')).toHaveCount(1);
    await expect(page.locator('footer')).toHaveCount(1);
    const hero=page.locator('.rbt-hero-banner-activation-2');
    expect(await hero.evaluate((el:any)=>!!el.swiper)).toBe(true);
    const bullets=hero.locator('..').locator('.swiper-pagination-bullet');
    if(await bullets.count()>1){await bullets.nth(1).click();await expect.poll(()=>hero.evaluate((el:any)=>el.swiper.realIndex)).not.toBe(0);}
    if (process.env['HOMEPAGE_SCREENSHOTS'] === '1') {
    fs.mkdirSync('artifacts/homepage-review',{recursive:true});
    await page.screenshot({path:`artifacts/homepage-review/home-${width}.png`,fullPage:true,animations:'disabled'});
    await reference.screenshot({path:`artifacts/homepage-review/template-${width}.png`,fullPage:true,animations:'disabled'});
    await page.screenshot({path:`artifacts/homepage-review/home-${width}-viewport.png`,animations:'disabled'});
    }
    const lookbook=page.locator('.rbt-lookbook-area .swiper-slide-active .rbt-card-title a').first();
    await lookbook.scrollIntoViewIfNeeded({timeout:10000});
    await expect(lookbook).toBeVisible();
    await expect.poll(()=>lookbook.evaluate(el=>{
      let opacity=1;
      for(let node:Element|null=el;node;node=node.parentElement)opacity*=Number(getComputedStyle(node).opacity);
      return opacity;
    })).toBeGreaterThan(0.9);
    await page.locator('app-home [data-bs-target="#quickviewModal"]').first().dispatchEvent('click');
    await expect(page.locator('#quickviewModal')).toBeVisible();
    await page.locator('#quickviewModal [data-bs-dismiss="modal"]').first().click({timeout:10000});
    await expect(page.locator('#quickviewModal')).toBeHidden();
    expect(errors).toEqual([]);
    await reference.close();
  });
}
