import { expect, Page, test } from '@playwright/test';
import { mockCart } from './mock-cart';

const product = (id:number) => ({id,name:'Bestseller '+id,code:'SKU-'+id,slug:'',price:100,currentPrice:id*10,stockCount:5,shortDescription:'',fullDescription:'',createdTime:'',lastUpdatedTime:'',categories:[],files:[{id,name:'Product image',contentType:'image/svg+xml',isDefault:true,url:'/bestseller-'+id+'.svg'}]});
const tab = (period:string,start:number,count=4) => ({period,items:Array.from({length:count},(_,index)=>product(start+index))});
const selling = {isEnabled:true,isCustomized:true,heading:'Top Selling Items',description:'Purchased and delivered favourites',tabs:[tab('week',1),tab('month',5),tab('all',9)]};
async function setup(page:Page,configuration:any=selling){
  await mockCart(page,Array.from({length:12},(_,index)=>product(index+1)));
  await page.route('**/api/ecommerce/categories',r=>r.fulfill({json:[]}));
  await page.route('**/api/ecommerce/auth/me',r=>r.fulfill({status:401}));
  await page.route('**/api/ecommerce/homepage',r=>r.fulfill({json:{designId:1,isCustomized:true,carouselEnabled:false,slides:[],headingStripEnabled:false,headingItems:[],
    collection:{isEnabled:false,isCustomized:true,items:[]},banners:{isEnabled:false,isCustomized:true,items:[]},
    recommendations:{isEnabled:false,isCustomized:true,items:[]},clearance:{isEnabled:false,isCustomized:true,items:[]},weeklyItem:{isEnabled:false,isCustomized:true,product:null},lookbook:{isEnabled:false,isCustomized:true,points:[],products:[]},topSelling:configuration}}));
  await page.route('**/bestseller-*.svg',r=>r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="624" height="846"><rect width="624" height="846" fill="#d4c6a8"/></svg>'}));
  await page.route('**/api/ecommerce/products/*',r=>r.fulfill({json:product(Number(new URL(r.request().url()).pathname.split('/').pop()))}));
  await page.route('**/api/ecommerce/products/*/reviews*',r=>r.fulfill({json:{isEnabled:false,items:[],totalCount:0,averageRating:0}}));
  await page.route('**/api/ecommerce/products/*/upsells',r=>r.fulfill({json:{reviewsEnabled:false,items:[]}}));
  await page.route('**/api/ecommerce/products/*/cross-sells',r=>r.fulfill({json:[]}));
  await page.route('**/api/ecommerce/products/*/activity',r=>r.fulfill({json:{showSales:false,showViewers:false}}));
  await page.goto('/');
  return page.locator('[data-homepage-top-selling]');
}

for(const mobile of [false,true]){
  test('template top-selling tabs use exactly four real products: '+(mobile?'mobile':'desktop'),async({page})=>{
    if(mobile)await page.setViewportSize({width:390,height:844});
    const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
    const section=await setup(page);await expect(section).toBeVisible();
    await expect(section.getByRole('tab')).toHaveCount(3);await expect(section.getByRole('tab',{name:'This Year',exact:true})).toHaveCount(0);
    await expect(section.locator('article')).toHaveCount(4);await expect(section).toContainText('Bestseller 1');
    await expect(section.locator('.recommended-rating')).toHaveCount(0);await expect(section.locator('.recommended-arrival')).toHaveCount(0);
    await section.getByRole('tab',{name:'This Month',exact:true}).click();await expect(section).toContainText('Bestseller 5');await expect(section).not.toContainText('Bestseller 1');
    await section.getByRole('tab',{name:'This Month',exact:true}).press('ArrowRight');
    await expect(section.getByRole('tab',{name:'All Time',exact:true})).toHaveAttribute('aria-selected','true');await expect(section).toContainText('Bestseller 9');
    await section.getByRole('tab',{name:'All Time',exact:true}).press('Home');await expect(section).toContainText('Bestseller 1');
    const first=section.locator('article').first();await expect(first.locator('app-product-price')).toContainText('₹10.00');
    await first.getByRole('button',{name:'Add To Cart',exact:true}).click();
    const cart=page.locator('.rbt-cart-side-menu');await expect(cart).toHaveClass(/side-menu-active/);await expect(cart).toContainText('Bestseller 1');await cart.locator('.minicart-close-button').click();
    await section.evaluate(element=>window.scrollTo({top:scrollY+element.getBoundingClientRect().top-160,behavior:'instant'}));
    await section.screenshot({path:'test-results/homepage-top-selling-'+(mobile?'mobile':'desktop')+'.png',animations:'disabled'});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
    await first.locator('.rbt-card-title a').click();await expect(page).toHaveURL(/productId=1/);expect(errors).toEqual([]);
  });
}
for(const configuration of [{...selling,isEnabled:false},{...selling,tabs:[]},{...selling,tabs:[tab('week',1,3)]}]){
  test('hides disabled or incomplete top-selling configuration '+JSON.stringify(configuration.tabs.map(item=>item.items.length))+' '+configuration.isEnabled,async({page})=>{
    const section=await setup(page,configuration);await expect(section).toHaveCount(0);
    await expect(page.locator('#rbt-product-block-03')).toHaveCount(0);
  });
}
test('omits incomplete periods and uses a generic slot when no uploaded photo exists',async({page})=>{
  const week=tab('week',1);week.items[0].files=[];
  const section=await setup(page,{...selling,tabs:[week,tab('month',5,3)]});
  await expect(section.getByRole('tab')).toHaveCount(1);await expect(section.locator('article')).toHaveCount(4);
  await expect(section.locator('article').first().getByRole('img',{name:'No product image'})).toBeVisible();
});
