import { expect, test } from '@playwright/test';
import { mockCart } from './mock-cart';

const customer = {id: 7, firstName: 'Test', lastName: 'Customer', email: 'customer@example.test', phone: '1234567890'};
const home = {id: 1, name: 'Home', phone: '1234567890', line1: 'First street', line2: '', line3: '', pincode: '123456', countryId: null, stateId: null, cityId: null};
const office = {...home, id: 2, name: 'Office', line1: 'Second street'};

for (const width of [1440, 390]) {
  test('cart manages saved delivery addresses and carries the selection to checkout at ' + width, async ({page}) => {
    await page.setViewportSize({width,height:900});
    let addresses = [home,office];
    let defaultId = 1;
    await mockCart(page);
    await page.route('**/api/ecommerce/categories', route=>route.fulfill({json:[]}));
    await page.route('**/api/ecommerce/auth/me', route=>route.fulfill({json:customer}));
    await page.route('**/api/ecommerce/wishlist', route=>route.fulfill({json:{items:[],csrfToken:'csrf'}}));
    await page.route('**/api/ecommerce/payments/methods', route=>route.fulfill({json:{cashOnDeliveryEnabled:true,razorpayEnabled:false,mode:1}}));
    await page.route('**/api/ecommerce/payments/active', route=>route.fulfill({status:204}));
    await page.route('**/api/ecommerce/addresses{,/**}', async route=>{
      const method=route.request().method(), path=new URL(route.request().url()).pathname;
      if(method==='GET') return route.fulfill({json:{addresses,defaultId,csrfToken:'csrf'}});
      if(method==='PUT'&&path.endsWith('/default')) defaultId=Number(path.split('/').at(-2));
      else if(method==='PUT') {
        const id=Number(path.split('/').at(-1));
        addresses=addresses.map(row=>row.id===id?{...row,...route.request().postDataJSON()}:row);
      } else if(method==='DELETE') addresses=addresses.filter(row=>row.id!==Number(path.split('/').at(-1)));
      return route.fulfill({status:204});
    });
    await page.route('**/api/ecommerce/checkout**', async route=>{
      const path=new URL(route.request().url()).pathname.replace('/api/ecommerce/checkout','');
      if(path==='/addresses'&&route.request().method()==='POST'){
        const address={...route.request().postDataJSON(),id:3};addresses.push(address);
        return route.fulfill({json:address});
      }
      if(path==='/addresses')return route.fulfill({json:{addresses,defaultId,csrfToken:'csrf'}});
      if(path==='/countries')return route.fulfill({json:[]});
      return route.fulfill({json:{quote:{cartVersion:1,quoteHash:'test',items:[],quantity:0,totalAmount:0},csrfToken:'csrf'}});
    });
    await page.goto('/cart');
    const cartPage=page.locator('app-cart > .rbt-cart-page');
    await expect(cartPage.locator('#rbt-collapse-item-3')).toHaveCount(0);
    await expect(cartPage.getByRole('button',{name:/Share Cart/})).toHaveCount(0);
    const section=page.locator('app-cart-delivery-address');
    const picker=section.getByLabel('Deliver to');
    await expect(picker).toHaveValue('1');
    await picker.selectOption('2');
    await expect(section.locator('.cart-selected-address')).toContainText('Second street');
    await section.getByRole('button',{name:'Edit',exact:true}).click();
    const editor=section.locator('app-checkout-address');
    await expect(editor.getByLabel('Address line 1 *')).toHaveValue('Second street');
    await editor.getByLabel('Address line 1 *').fill('Updated street');
    await editor.getByRole('button',{name:'Save address'}).click();
    await expect(section.locator('.cart-selected-address')).toContainText('Updated street');
    await section.getByRole('button',{name:'Add new address'}).click();
    await editor.getByLabel('Name *',{exact:true}).fill('New home');
    await editor.getByLabel('Address line 1 *').fill('New street');
    await editor.getByLabel('Postal code *').fill('679521');
    await editor.getByRole('button',{name:'Save address'}).click();
    await expect(picker).toHaveValue('3');
    await section.getByRole('button',{name:'Set as default'}).click();
    await expect(section.locator('.address-default')).toBeVisible();
    await picker.selectOption('2');
    await expect(section.getByRole('link',{name:'Manage addresses'})).toHaveAttribute('href','/addresses');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    await page.locator('app-cart > .rbt-cart-page .checkout-btn a').click();
    await expect(page).toHaveURL(/\/checkout$/);
    await expect(page.getByRole('radio',{name:/Office/})).toBeChecked();
    await expect(page.getByRole('radio',{name:/New home/})).not.toBeChecked();
  });
}

test('guest cart offers sign in without requesting private addresses',async ({page})=>{
  await mockCart(page);
  let requests=0;
  await page.route('**/api/ecommerce/categories',route=>route.fulfill({json:[]}));
  await page.route('**/api/ecommerce/auth/me',route=>route.fulfill({status:401}));
  await page.route('**/api/ecommerce/addresses',route=>{requests++;return route.fulfill({status:401});});
  await page.goto('/cart');
  await expect(page.locator('app-cart-delivery-address').getByRole('button',{name:'Sign in'})).toBeVisible();
  expect(requests).toBe(0);
});
