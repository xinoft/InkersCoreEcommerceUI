import {test,expect} from '@playwright/test';
test('customer sees cancelled item delivery outcome and its audited reason',async({page})=>{
  await page.route('**/api/ecommerce/auth/me',route=>route.fulfill({json:{id:1,firstName:'Customer',email:'test@example.test'}}));
  await page.route('**/api/ecommerce/cart',route=>route.fulfill({json:{items:[],subtotal:0,totalQuantity:0,csrfToken:'csrf'}}));
  await page.route('**/api/ecommerce/wishlist',route=>route.fulfill({json:{items:[],csrfToken:'csrf'}}));
  await page.route('**/api/ecommerce/categories',route=>route.fulfill({json:[]}));
  await page.route('**/api/ecommerce/orders?*',route=>route.fulfill({json:{total:1,page:1,pageSize:10,items:[{id:7,orderNumber:'ORD-000007',createdAt:'2026-11-23T08:00:00Z',status:6,statusName:'Partial',totalAmount:200,quantity:2,items:[{id:11,name:'Refused product',code:'ONE',quantity:1,unitPrice:100,totalAmount:100,statusName:'Cancelled'},{id:12,name:'Delivered product',code:'TWO',quantity:1,unitPrice:100,totalAmount:100,statusName:'Completed'}],requests:[{id:3,orderItemId:11,kindName:'Customer refused delivery',status:'Customer refused delivery',reason:'Recipient refused the parcel at delivery',createdAt:'2026-11-23T09:00:00Z'}]}]}}));
  await page.goto('/order-history');const card=page.locator('.order-card');await card.locator(':scope > summary').click();
  const cells=card.locator('.order-item-status');await expect(cells.nth(0).locator('.order-status')).toHaveText('Cancelled');await expect(cells.nth(0).locator('.delivery-rejection-status')).toHaveText('Customer refused delivery');await expect(cells.nth(1).locator('.delivery-rejection-status')).toHaveCount(0);
  await cells.nth(0).locator('.item-request-history summary').click();await expect(cells.nth(0)).toContainText('Recipient refused the parcel at delivery');
});
