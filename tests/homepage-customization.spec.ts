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

test('disabled carousel hides saved slides while retaining the other homepage sections',async({page})=>{
  await mockCart(page);await page.route('**/api/ecommerce/categories',r=>r.fulfill({json:[]}));
  await page.route('**/api/ecommerce/homepage',r=>r.fulfill({json:{designId:1,isCustomized:true,carouselEnabled:false,slides:[{id:'saved',imageUrl:'/assets/images/banner/banner-1.jpg',smallHeading:'Saved',largeHeading:'Hidden collection',url:'/products'}]}}));
  await page.goto('/home');await expect(page.locator('[data-storefront-ready]')).toHaveCount(1);
  await expect(page.locator('.rbt-hero-banner-activation-2,.homepage-custom-carousel')).toHaveCount(0);
  await expect(page.getByText('Categories Your May Interested')).toBeVisible();
});

test('saved heading strip uses configured destinations and can be disabled independently',async({page})=>{
  await mockCart(page);await page.route('**/api/ecommerce/categories',r=>r.fulfill({json:[]}));
  let enabled=true;
  await page.route('**/api/ecommerce/homepage',r=>r.fulfill({json:{designId:1,isCustomized:true,carouselEnabled:false,slides:[],headingStripCustomized:true,headingStripEnabled:enabled,headingItems:[{id:'h1',heading:'Explore collection',url:'/products?categoryId=7'},{id:'h2',heading:'Featured product',url:'/product-details?productId=8'},{id:'h3',heading:'External collection',url:'https://example.test/collection'}]}}));
  await page.goto('/home');await expect(page.locator('[data-storefront-ready]')).toHaveCount(1);
  const strip=page.locator('[data-homepage-heading-strip]');await expect(strip).toBeVisible();
  await expect(strip.getByRole('link',{name:'Explore collection',exact:true})).toHaveAttribute('href','/products?categoryId=7');
  await expect(strip.getByRole('link',{name:'Featured product',exact:true})).toHaveAttribute('href','/product-details?productId=8');
  await expect(strip.getByRole('link',{name:'External collection',exact:true})).toHaveAttribute('href','https://example.test/collection');
  enabled=false;await page.reload();await expect(page.locator('[data-storefront-ready]')).toHaveCount(1);
  await expect(page.locator('.rbt-catagories-scroll-area')).toHaveCount(0);
  await expect(page.getByText('Categories Your May Interested')).toBeVisible();
});

for(const width of [1440,768,390])test(`collection grid retains fixed slots and optional labels at ${width}`,async({page})=>{
 await page.setViewportSize({width,height:1000});await mockCart(page);
 await page.route('**/api/ecommerce/categories',r=>r.fulfill({json:[]}));
 let enabled=true;
 await page.route('**/api/ecommerce/homepage',r=>r.fulfill({json:{designId:1,isCustomized:true,carouselEnabled:false,slides:[],collection:{isEnabled:enabled,isCustomized:true,heading:null,items:Array.from({length:8},(_,slot)=>({id:'tile-'+slot,slot,imageUrl:'/assets/images/catagory-img/cat-bg-01.webp',badge:slot===3?'Featured':null,smallHeading:null,largeHeading:null,buttonText:slot===0?'Browse collection':null,url:'/products?categoryId=7'}))}}}));
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/home');await expect(page.locator('[data-storefront-ready]')).toHaveCount(1);
 const grid=page.locator('[data-homepage-collection]');await expect(grid).toBeVisible();
 await expect(grid.locator('[data-collection-slot]')).toHaveCount(8);
 await expect(grid.locator('.wide')).toHaveCount(2);await expect(grid.locator('.rbt-component-section-title')).toHaveCount(0);
 await expect(grid.getByRole('link',{name:'Browse collection',exact:true}).last()).toHaveAttribute('href','/products?categoryId=7');
 const label=await grid.locator('.collection-card .inner>.rbt-btn').first().boundingBox();
 const first=await grid.locator('[data-collection-slot="0"]').boundingBox();
 expect(label!.x).toBeGreaterThanOrEqual(first!.x);expect(label!.x+label!.width).toBeLessThanOrEqual(first!.x+first!.width+1);
 if(width===1440){
  const small=await grid.locator('[data-collection-slot="0"]').boundingBox(),wide=await grid.locator('[data-collection-slot="3"]').boundingBox();
  expect(Math.abs(wide!.width-(2*small!.width+24))).toBeLessThan(2);
  expect(Math.abs(wide!.y-small!.y)).toBeLessThan(2);
 }
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);expect(errors).toEqual([]);
 await grid.screenshot({path:`test-results/homepage-collection-${width}.png`});
 enabled=false;await page.reload();await expect(page.locator('[data-storefront-ready]')).toHaveCount(1);
 await expect(page.locator('[data-homepage-collection]')).toHaveCount(0);
});

for(const width of [1440,768,390])test(`recommended cards show real data and image navigation at ${width}`,async({page})=>{
 await page.setViewportSize({width,height:1000});
 const products=Array.from({length:10},(_,index)=>({id:100+index,name:'Recommended product '+(index+1),code:'REC'+index,slug:'recommended-'+index,shortDescription:null,fullDescription:null,price:100,offerPrice:80,currentPrice:80,stockCount:5,createdTime:'2026-11-24T00:00:00Z',lastUpdatedTime:'2026-11-24T00:00:00Z',categories:[{id:7,name:'Collection',uniqueKey:'collection'}],files:[{id:1,name:'Image 1',contentType:'image/webp',fileSize:100,isDefault:true,url:'/assets/images/product-img/fashion/product-new-01-a-1.webp'},{id:2,name:'Image 2',contentType:'image/webp',fileSize:100,isDefault:false,url:'/assets/images/product-img/fashion/product-new-01-a-2.webp'}]}));
 await mockCart(page,products);await page.route('**/api/ecommerce/categories',r=>r.fulfill({json:[]}));
 await page.route('**/api/ecommerce/products/*',r=>r.fulfill({json:products[0]}));
 let enabled=true;
 await page.route('**/api/ecommerce/homepage',r=>r.fulfill({json:{designId:1,isCustomized:true,carouselEnabled:false,slides:[],recommendations:{isEnabled:enabled,isCustomized:true,heading:'Recommended Just For You',description:'Saved recommendation description',items:products}}}));
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/home');await expect(page.locator('[data-storefront-ready]')).toHaveCount(1);
 const section=page.locator('[data-homepage-recommendations]');await expect(section).toBeVisible();
 await expect(section.locator('[data-recommended-product]')).toHaveCount(10);
 const first=section.locator('[data-recommended-product="100"]');
 await expect(first.locator('.rbt-card-title a')).toHaveAttribute('href','/product-details?productId=100');
 await first.getByRole('button',{name:'Next product image',exact:true}).click();
 await expect(first.locator('.rbt-prd-img')).toHaveAttribute('src',products[0].files[1].url);
 await first.getByRole('button',{name:'Product image 1',exact:true}).click();
 await expect(first.locator('.rbt-prd-img')).toHaveAttribute('src',products[0].files[0].url);
 await section.screenshot({path:`test-results/homepage-recommendations-${width}.png`});
 await section.getByRole('button',{name:'Next recommended products',exact:true}).click();
 await expect.poll(()=>section.locator('.recommendation-track').evaluate(e=>e.scrollLeft)).toBeGreaterThan(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);expect(errors).toEqual([]);
 enabled=false;await page.reload();await expect(page.locator('[data-storefront-ready]')).toHaveCount(1);
 await expect(page.locator('[data-homepage-recommendations]')).toHaveCount(0);
});

for(const width of [1440,390])test('promotional banners preserve layout and optional text at '+width,async({page})=>{
 await page.setViewportSize({width,height:1000});await mockCart(page);await page.route('**/api/ecommerce/categories',r=>r.fulfill({json:[]}));
 let enabled=true;const items=[8,9].map((slot,index)=>({id:'banner-'+slot,slot,imageUrl:'/assets/images/product-banner/product-banner-img-04.webp',smallHeading:index?'SALE UPTO 70%':null,largeHeading:index?'SEAL THE DEAL NOW':null,description:index?'Shop the latest collection.':null,buttonText:index?'Shop Now':null,url:'/products?categoryId=7'}));
 await page.route('**/api/ecommerce/homepage',r=>r.fulfill({json:{designId:1,isCustomized:true,slides:[],banners:{isEnabled:enabled,isCustomized:true,items}}}));
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));await page.goto('/home');
 const section=page.locator('[data-homepage-banners]');await expect(section.locator('[data-banner-slot]')).toHaveCount(2);
 await expect(section.locator('[data-banner-slot="8"] h2')).toHaveCount(0);await expect(section.locator('.rbt-btn')).toHaveAttribute('href','/products?categoryId=7');
 await expect(page.locator('.rbt-preloader')).toBeHidden();await section.scrollIntoViewIfNeeded();await section.screenshot({path:'test-results/homepage-banners-'+width+'.png'});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);expect(errors).toEqual([]);
 enabled=false;await page.reload();await expect(section).toHaveCount(0);
});

for(const width of [1440,768,390])test(`clearance cards count down and expire at ${width}`,async({page})=>{
 await page.setViewportSize({width,height:1000});
 const products=Array.from({length:10},(_,index)=>({id:100+index,name:'Recommended product '+(index+1),code:'REC'+index,slug:'recommended-'+index,shortDescription:null,fullDescription:null,price:100,offerPrice:80,currentPrice:80,stockCount:5,createdTime:'2026-11-24T00:00:00Z',lastUpdatedTime:'2026-11-24T00:00:00Z',categories:[{id:7,name:'Collection',uniqueKey:'collection'}],files:[{id:1,name:'Image 1',contentType:'image/webp',fileSize:100,isDefault:true,url:'/assets/images/product-img/fashion/product-new-01-a-1.webp'},{id:2,name:'Image 2',contentType:'image/webp',fileSize:100,isDefault:false,url:'/assets/images/product-img/fashion/product-new-01-a-2.webp'}]}));
 await mockCart(page,products);await page.route('**/api/ecommerce/categories',r=>r.fulfill({json:[]}));
 await page.route('**/api/ecommerce/products/*',r=>r.fulfill({json:products[0]}));
 let enabled=true;
 await page.route('**/api/ecommerce/homepage',r=>r.fulfill({json:{designId:1,isCustomized:true,carouselEnabled:false,slides:[],clearance:{endsAt:new Date(Date.now()+172800000).toISOString(),isEnabled:enabled,isCustomized:true,heading:'Last Chance Clearance Sale',description:'Shop the clearance collection before time runs out.',items:products}}}));
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/home');await expect(page.locator('[data-storefront-ready]')).toHaveCount(1);
 const section=page.locator('[data-homepage-clearance]');await expect(section).toBeVisible();
 await expect(section.locator('.rbt-card-body').first()).toHaveCSS('background-color','rgb(255, 255, 255)');
 await expect(section.locator('.rbt-corner-portion-wrapper').first()).toHaveCSS('background-color','rgb(255, 255, 255)');
 expect(await section.locator('.rbt-corner-portion-wrapper').first().evaluate(element=>getComputedStyle(element,'::after').boxShadow)).toContain('rgb(255, 255, 255)');
 await expect(section.locator('[data-recommended-product]')).toHaveCount(10);
 const first=section.locator('[data-recommended-product="100"]');
 await expect(first.locator('.rbt-card-title a')).toHaveAttribute('href','/product-details?productId=100');
 await first.getByRole('button',{name:'Next product image',exact:true}).click();
 await expect(first.locator('.rbt-prd-img')).toHaveAttribute('src',products[0].files[1].url);
 await first.getByRole('button',{name:'Product image 1',exact:true}).click();
 await expect(first.locator('.rbt-prd-img')).toHaveAttribute('src',products[0].files[0].url);
 await expect(page.locator('.rbt-preloader')).toBeHidden();await expect(section.getByRole('timer')).toBeVisible();
 await section.screenshot({path:`test-results/homepage-clearance-${width}.png`});
 await section.getByRole('button',{name:'Next clearance products',exact:true}).click();
 await expect.poll(()=>section.locator('.recommendation-track').evaluate(e=>e.scrollLeft)).toBeGreaterThan(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);expect(errors).toEqual([]);
 const seconds=await section.locator('.clearance-clock strong').last().textContent();await page.clock.install();await page.clock.fastForward(1000);await expect(section.locator('.clearance-clock strong').last()).not.toHaveText(seconds!);
 await page.clock.fastForward(172801000);await expect(section).toHaveCount(0);expect(errors).toEqual([]);
 enabled=false;await page.reload();await expect(page.locator('[data-storefront-ready]')).toHaveCount(1);
 await expect(page.locator('[data-homepage-clearance]')).toHaveCount(0);
});

for(const width of [1440,768,390])test('Item of the Week uses real details and gallery at '+width,async({page})=>{
 await page.setViewportSize({width,height:1000});
 await page.route('**/api/ecommerce/stock-warning',r=>r.fulfill({json:{isEnabled:true}}));
 const product={id:501,name:'Featured cotton shirt',code:'WEEK501',slug:'featured-shirt',shortDescription:'Comfortable cotton for everyday wear.',fullDescription:null,price:100,currentPrice:80,offerPrice:80,stockCount:5,createdTime:'2026-11-24T00:00:00Z',lastUpdatedTime:'2026-11-24T00:00:00Z',colour:'#000000',size:'S',categories:[{id:7,name:'Cotton collection',uniqueKey:'cotton'}],variants:[{id:502,name:'Red large shirt',code:'WEEK502',colour:'#ff0000',size:'L'}],files:[{id:1,name:'First',contentType:'image/webp',fileSize:100,isDefault:true,url:'/assets/images/product-img/fashion/product-new-01-a-1.webp'},{id:2,name:'Second',contentType:'image/webp',fileSize:100,isDefault:false,url:'/assets/images/product-img/fashion/product-new-01-a-2.webp'}]};
 await mockCart(page,[product]);await page.route('**/api/ecommerce/categories',r=>r.fulfill({json:[]}));await page.route('**/api/ecommerce/products/501',r=>r.fulfill({json:product}));
 let enabled=true,available=true;await page.route('**/api/ecommerce/homepage',r=>r.fulfill({json:{designId:1,isCustomized:true,carouselEnabled:false,slides:[],clearance:{isEnabled:false,isCustomized:true,heading:null,description:null,endsAt:null,items:[]},weeklyItem:{isEnabled:enabled,isCustomized:true,heading:'Item Of The Week',product:available?product:null}}}));
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));await page.goto('/home');const section=page.locator('[data-homepage-weekly-item]');await expect(section).toBeVisible();await expect(page.locator('.rbt-preloader')).toBeHidden();
 await expect(section.getByRole('heading',{name:product.name})).toBeVisible();await expect(section.locator('.weekly-saving')).toHaveText('-20%');await expect(section.getByRole('link',{name:'Colour #ff0000',exact:true})).toHaveAttribute('href','/product-details?productId=502');
 const purchase=section.locator('.weekly-purchase');
 const assertPurchaseAlignment=async()=>{
  const quantity=await purchase.locator('.rbt-qty-area').boundingBox(),button=await purchase.locator(':scope>button').boundingBox();
  expect(Math.abs(quantity!.y-button!.y)).toBeLessThan(1);
  expect(quantity!.height).toBe(48);expect(button!.height).toBe(48);
  expect(button!.x).toBeGreaterThan(quantity!.x+quantity!.width);
  expect(button!.x+button!.width).toBeLessThanOrEqual(width);
 };
 await assertPurchaseAlignment();
 await purchase.getByRole('button',{name:'Increase quantity'}).click();await expect(purchase.getByRole('spinbutton',{name:'Quantity'})).toHaveValue('2');
 await section.scrollIntoViewIfNeeded();await section.screenshot({path:'test-results/homepage-weekly-'+width+'.png'});await section.getByRole('button',{name:'Next featured product images'}).click();await expect(section.locator('.weekly-photo>img').first()).toHaveAttribute('src',product.files[1].url);
 await expect(section.locator('.stock-warning-badge.low')).toHaveText('5 stocks left');expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);expect(errors).toEqual([]);
 product.stockCount=0;await page.reload();await expect(purchase.getByRole('button',{name:'Out of stock',exact:true})).toBeDisabled();await expect(page.locator('.rbt-preloader')).toBeHidden();await assertPurchaseAlignment();
 await section.screenshot({path:'test-results/homepage-weekly-out-of-stock-'+width+'.png'});
 enabled=false;await page.reload();await expect(section).toHaveCount(0);enabled=true;available=false;await page.reload();await expect(section).toHaveCount(0);
});

test('unconfigured Item of the Week stays independent of configured clearance visibility',async({page})=>{
 await mockCart(page);await page.route('**/api/ecommerce/categories',r=>r.fulfill({json:[]}));await page.route('**/api/ecommerce/homepage',r=>r.fulfill({json:{designId:1,isCustomized:true,slides:[],clearance:{isEnabled:false,isCustomized:true,endsAt:null,items:[]}}}));
 await page.goto('/home');await expect(page.locator('#rbt-product-block-02')).toBeVisible();await expect(page.locator('[data-template-clearance]')).toHaveCount(0);
});

for(const width of [1440,768,390])test('lookbook points stay on the image and reveal linked products at '+width,async({page})=>{
 await page.setViewportSize({width,height:1000});
 const products=Array.from({length:6},(_,i)=>({id:610+i,name:'Lookbook product '+(i+1),code:'LOOK'+i,slug:'lookbook-'+i,shortDescription:null,fullDescription:null,price:100,currentPrice:80,stockCount:5,createdTime:'2026-11-24T00:00:00Z',lastUpdatedTime:'2026-11-24T00:00:00Z',categories:[],files:[{id:1,name:'Product',contentType:'image/webp',fileSize:100,isDefault:true,url:'/assets/images/product-img/fashion/product-new-01-a-1.webp'}]}));
 const points=products.map((product,i)=>({id:'point-'+i,productId:product.id,x:20+i%3*30,y:i<3?20:80}));
 await mockCart(page,products);await page.route('**/api/ecommerce/categories',r=>r.fulfill({json:[]}));let enabled=true,available=true;
 await page.route('**/api/ecommerce/homepage',r=>r.fulfill({json:{designId:1,isCustomized:true,carouselEnabled:false,slides:[],lookbook:{isEnabled:enabled,isCustomized:true,heading:'Lookbook Special Denim',imageUrl:'/assets/images/lookbook-images/lookbook-image-01.webp',points:available?points:[],products:available?products:[]}}}));
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));await page.goto('/home');const section=page.locator('[data-homepage-lookbook]');await expect(section).toBeVisible();await expect(page.locator('.rbt-preloader')).toBeHidden();await expect(section.locator('[data-lookbook-point]')).toHaveCount(6);
 const picture=section.locator('.lookbook-image>img');await expect(picture).toBeVisible();const bounds=await picture.boundingBox(),marker=await section.locator('[data-lookbook-point="point-0"]').boundingBox();expect(Math.abs(marker!.x+marker!.width/2-(bounds!.x+bounds!.width*.2))).toBeLessThan(1);expect(Math.abs(marker!.y+marker!.height/2-(bounds!.y+bounds!.height*.2))).toBeLessThan(1);
 await section.scrollIntoViewIfNeeded();await section.screenshot({path:'test-results/homepage-lookbook-'+width+'.png'});await section.getByRole('button',{name:'View Lookbook product 6',exact:true}).click();await expect(section.locator('[data-lookbook-product="615"]')).toHaveClass(/active/);await expect.poll(()=>section.locator('.lookbook-track').evaluate(e=>e.scrollLeft)).toBeGreaterThan(0);
 await section.getByRole('button',{name:'View Lookbook product 1',exact:true}).focus();await page.keyboard.press('Enter');await expect(section.locator('[data-lookbook-product="610"]')).toHaveClass(/active/);expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);expect(errors).toEqual([]);
 enabled=false;await page.reload();await expect(section).toHaveCount(0);enabled=true;available=false;await page.reload();await expect(section).toHaveCount(0);
});
for(const width of [1440,768,390])test(`lookbook pagination stays inside its white section at ${width}`,async({page})=>{
 await page.setViewportSize({width,height:1000});await mockCart(page);
 await page.route('**/api/ecommerce/categories',route=>route.fulfill({json:[]}));
 await page.route('**/api/ecommerce/homepage',route=>route.fulfill({json:{designId:1,isCustomized:true,carouselEnabled:false,slides:[],recommendations:{isEnabled:false},clearance:{isEnabled:false},weeklyItem:{isEnabled:false},lookbook:{isEnabled:true,isCustomized:false},topSelling:{isEnabled:false},youtubeShorts:{isEnabled:false},instagramReels:{isEnabled:false}}}));
 await page.goto('/home');await expect(page.locator('.rbt-preloader')).toBeHidden();
 const section=page.locator('[data-template-lookbook]');await section.scrollIntoViewIfNeeded();
 const dots=section.locator('.swiper-pagination-bullet');await expect(dots.first()).toBeVisible();
 const gap=await section.evaluate(element=>{
  const lowest=Math.max(...Array.from(element.querySelectorAll('.swiper-pagination-bullet')).map(dot=>dot.getBoundingClientRect().bottom));
  return element.getBoundingClientRect().bottom-lowest;
 });
 // The active bullet has an outer ring, which also needs room above the next background.
 expect(gap).toBeGreaterThanOrEqual(12);
 await section.screenshot({path:`test-results/lookbook-pagination-${width}.png`,animations:'disabled'});
});
