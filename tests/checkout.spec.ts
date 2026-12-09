import { test, expect, Page } from '@playwright/test';

const customer = { id: 7, firstName: 'Anoop', lastName: 'Test', email: 'test@example.test', phone: null };
const address = { id: 1, name: 'Home', phone: '1234567890', line1: 'First street', line2: '', line3: '', countryId: 1, stateId: 2, cityId: 3, pincode: '123456', countryName: 'Country', stateName: 'State', cityName: 'City' };
const quote = { cartVersion: 4, quoteHash: 'a'.repeat(64), items: [{ productId: 10, name: 'API Shirt', quantity: 2, unitPrice: 12.5, totalAmount: 25 }], quantity: 2, totalAmount: 25 };
const receipt = { id: 12, orderNumber: 'ORD-000012', totalAmount: 25, quantity: 2, createdAt: '2026-09-23T10:00:00Z', address, items: quote.items };
const cartLine = { product: { id: 10, name: 'API Shirt', code: 'SHIRT10', slug: 'api-shirt', stockCount: 10, currentPrice: 12.5, files: [], categories: [] }, quantity: 2, lineTotal: 25 };

async function setup(page: Page, options: { guest?: boolean; emptyAddresses?: boolean; failure?: 'price' | 'network' } = {}) {
  let addresses = options.emptyAddresses ? [] : [address, { ...address, id: 2, name: 'Office', line1: 'Second street' }];
  let posts: any[] = [], saved: any[] = [], completed = false, failures = 0;
  await page.route('**/api/ecommerce/wishlist',r=>r.fulfill({json:{items:[],csrfToken:'csrf'}}));
  await page.route('**/api/ecommerce/categories', r => r.fulfill({ json: [] }));
  await page.route('**/api/ecommerce/auth/me', r => r.fulfill(options.guest ? { status: 401 } : { status: 200, json: customer }));
  await page.route('**/api/ecommerce/cart', r => r.fulfill({ json: { items: completed ? [] : [cartLine], subtotal: completed ? 0 : 25, totalQuantity: completed ? 0 : 2, stockAdjusted: false, csrfToken: 'csrf' } }));
  await page.route('**/api/ecommerce/payments/methods', r => r.fulfill({ json: { cashOnDeliveryEnabled: true, razorpayEnabled: false, mode: 1 } }));
  await page.route('**/api/ecommerce/payments/active', r => r.fulfill({ status: 204 }));
  await page.route('**/api/ecommerce/checkout**', async r => {
    const url = new URL(r.request().url());
    const path = url.pathname.replace('/api/ecommerce/checkout', '');
    if (path === '/addresses' && r.request().method() === 'POST') {
      expect(r.request().headers()['x-storefront-csrf']).toBe('csrf');
      const a = { ...r.request().postDataJSON(), id: 3 }; saved.push(a); addresses.push(a);
      return r.fulfill({ json: a });
    }
    if (path === '/addresses') return r.fulfill({ json: { addresses, csrfToken: 'csrf' } });
    if (path === '/countries') return r.fulfill({ json: [{ id: 1, name: 'Country' }] });
    if (path === '/states') return r.fulfill({ json: [{ id: 2, name: 'State' }] });
    if (path === '/cities') return r.fulfill({ json: [{ id: 3, name: 'City' }] });
    if (path.startsWith('/orders/')) return r.fulfill(completed ? { json: receipt } : { status: 404 });
    if (path === '/orders') {
      expect(r.request().headers()['x-storefront-csrf']).toBe('csrf');
      const body = r.request().postDataJSON(); posts.push(body);
      expect(Object.keys(body).sort()).toEqual(['addressId', 'cartVersion', 'operationId', 'quoteHash']);
      if (options.failure === 'price' && failures++ === 0) return r.fulfill({ status: 409, json: { rejected: true, message: 'Product prices changed. Refresh checkout and review the updated total.' } });
      completed = true;
      if (options.failure === 'network' && failures++ === 0) return r.abort('failed');
      return r.fulfill({ json: { ...receipt, address: addresses.find(a => a.id === body.addressId) } });
    }
    return r.fulfill({ json: { quote, csrfToken: 'csrf' } });
  });
  return { posts, saved };
}

test('guests must sign in before checkout', async ({ page }) => {
  await setup(page, { guest: true }); await page.goto('/checkout');
  await expect(page.getByRole('heading', { name: 'Sign in to checkout' })).toBeVisible();
  await expect(page.locator('app-checkout > .rbt-component-area').getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Place order', exact: true })).toHaveCount(0);
});

test('Razorpay callback uses the same server transaction and shows a verified receipt', async ({ page }) => {
  await setup(page);
  const id = '11111111-2222-3333-4444-555555555555';
  const online = { transactionId: id, status: 2, razorpayOrderId: 'order_synthetic', keyId: 'rzp_test_synthetic', amount: 2500, currency: 'INR', expiresAt: '2099-01-01T00:00:00Z', orderId: null, failureReason: null, order: null };
  let begins = 0, verified = 0;
  await page.route('**/api/ecommerce/payments/methods', route => route.fulfill({ json: { cashOnDeliveryEnabled: true, razorpayEnabled: true, mode: 1 } }));
  await page.route('**/api/ecommerce/payments/razorpay', route => { begins++; expect(route.request().headers()['x-storefront-csrf']).toBe('csrf'); return route.fulfill({ json: online }); });
  await page.route('**/api/ecommerce/payments/*/refresh', route => route.fulfill({ json: online }));
  await page.route('**/api/ecommerce/payments/*/verify', route => {
    verified++;
    expect(route.request().postDataJSON()).toEqual({ paymentId: 'pay_synthetic', orderId: 'order_synthetic', signature: 'test-signature' });
    return route.fulfill({ json: { ...online, status: 4, orderId: 12, order: { ...receipt, paymentMethod: 'Razorpay', paymentMode: 1 } } });
  });
  await page.route('https://checkout.razorpay.com/v1/checkout.js', route => route.fulfill({ contentType: 'application/javascript', body: 'window.Razorpay=class{constructor(o){this.o=o}open(){this.o.handler({razorpay_payment_id:"pay_synthetic",razorpay_order_id:"order_synthetic",razorpay_signature:"test-signature"})}};' }));
  await page.goto('/checkout');
  await page.getByRole('radio', { name: /Pay online with Razorpay/ }).check();
  await page.getByRole('button', { name: 'Pay now', exact: true }).click();
  await expect(page.getByText('Payment verified and received.', { exact: false })).toBeVisible();
  expect(begins).toBe(1); expect(verified).toBe(1);
});

test('pending Razorpay capture survives reload and never starts a second transaction', async ({ page }) => {
  await setup(page);
  let begins = 0, refreshes = 0, started = false;
  const online = { transactionId: '22222222-2222-3333-4444-555555555555', status: 2, razorpayOrderId: 'order_synthetic', keyId: 'rzp_test_synthetic', amount: 2500, currency: 'INR', expiresAt: '2099-01-01T00:00:00Z', orderId: null, failureReason: null, order: null };
  const pending = { ...online, status: 3, keyId: null, razorpayOrderId: null };
  await page.route('**/api/ecommerce/payments/methods', route => route.fulfill({ json: { cashOnDeliveryEnabled: false, razorpayEnabled: true, mode: 1 } }));
  await page.route('**/api/ecommerce/payments/active', route => started ? route.fulfill({ json: pending }) : route.fulfill({ status: 204 }));
  await page.route('**/api/ecommerce/payments/razorpay', route => { begins++; started=true; return route.fulfill({json: online}); });
  await page.route('**/api/ecommerce/payments/*/refresh', route => {
    refreshes++;
    return route.fulfill({ json: refreshes === 1 ? online : refreshes === 2 ? pending : { ...online, status: 4, orderId: 12, order: { ...receipt, paymentMethod: 'Razorpay' } } });
  });
  await page.route('https://checkout.razorpay.com/v1/checkout.js', route => route.fulfill({ contentType: 'application/javascript', body: 'window.Razorpay=class{constructor(o){this.o=o}open(){this.o.modal.ondismiss()}};' }));
  await page.goto('/checkout');
  await page.getByRole('button', { name: 'Pay now', exact: true }).click();
  await expect(page.getByText('Your payment is being verified. Do not pay again.')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Your payment is being verified. Do not pay again.')).toBeVisible();
  await page.getByRole('button', { name: 'Check payment status' }).click();
  await expect(page.getByText('Payment verified and received.', { exact: false })).toBeVisible();
  expect(begins).toBe(1);
});

for (const mobile of [false, true]) {
  test('saved-address checkout ' + (mobile ? 'mobile' : 'desktop'), async ({ page }) => {
    if (mobile) await page.setViewportSize({ width: 390, height: 844 });
    const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
    const state = await setup(page); await page.goto('/checkout');
    await expect(page.locator('.rbt-preloader')).toBeHidden();
    await expect(page.locator('.checkout-address-card')).toHaveCount(2);
    await page.getByRole('radio', { name: /Office/ }).check();
    await expect(page.locator('.checkout-summary-line')).toContainText('API Shirt');
    if (!mobile) await page.screenshot({ path: 'test-results/checkout-desktop.png', fullPage: false });
    await page.getByRole('button', { name: 'Place order', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Thank you! Your order has been placed.' })).toBeVisible();
    expect(state.posts).toHaveLength(1); expect(state.posts[0].addressId).toBe(2);
    expect(errors).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test('new delivery address is prefilled, validated and selected', async ({ page }) => {
  const state = await setup(page, { emptyAddresses: true }); await page.goto('/checkout');
  const form = page.locator('app-checkout-address');
  await expect(form.getByLabel('Name *', { exact: true })).toHaveValue('Anoop Test');
  await expect(page.getByRole('button', { name: 'Place order', exact: true })).toBeDisabled();
  await form.getByRole('button', { name: 'Save address' }).click();
  await expect(form.getByRole('alert')).toContainText('required');
  await form.getByLabel('Phone *', { exact: true }).fill('1234567890');
  await form.getByLabel('Address line 1 *', { exact: true }).fill('New street');
  await form.getByLabel('Postal code *', { exact: true }).fill('123456');
  await form.getByLabel('Country', { exact: true }).selectOption({ label: 'Country' });
  await form.getByLabel('State', { exact: true }).selectOption({ label: 'State' });
  await form.getByLabel('City', { exact: true }).selectOption({ label: 'City' });
  await page.screenshot({ path: 'test-results/checkout-new-address.png', fullPage: false });
  await form.getByRole('button', { name: 'Save address' }).click();
  await expect(form).toHaveCount(0); expect(state.saved).toHaveLength(1);
  expect(state.saved[0].cityId).toBe(3);
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await expect(page.getByText('ORD-000012', { exact: true })).toBeVisible();
  expect(state.posts[0].addressId).toBe(3);
});

test('changed price forces checkout refresh before resubmission', async ({ page }) => {
  const state = await setup(page, { failure: 'price' }); await page.goto('/checkout');
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await expect(page.locator('.checkout-error')).toContainText('prices changed');
  await expect(page.getByRole('button', { name: 'Place order', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Refresh checkout' }).click();
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await expect(page.getByText('ORD-000012', { exact: true })).toBeVisible();
  expect(state.posts).toHaveLength(2);
  expect(state.posts[0].operationId).not.toBe(state.posts[1].operationId);
});

test('changing the delivery address reviews the new server-calculated shipping amount before order placement', async ({ page }) => {
  const state = await setup(page);
  const hashes = { 1: 'a'.repeat(64), 2: 'b'.repeat(64) };
  await page.route(/\/api\/ecommerce\/checkout(?:\?.*)?$/, route => {
    const selected = Number(new URL(route.request().url()).searchParams.get('addressId')) === 2 ? 2 : 1;
    const charge = selected === 1 ? 80 : 180;
    return route.fulfill({ json: { quote: { ...quote, quoteHash: hashes[selected], chargeableWeightKg: 0.8, deliveryCharge: charge, totalAmount: 25 + charge }, csrfToken: 'csrf' } });
  });
  await page.goto('/checkout');
  const summary = page.locator('app-checkout .rbt-sidebar-cart.sticky-top');
  await expect(summary).toContainText('₹80.00');
  await expect(summary).not.toContainText('0.8 kg');
  await page.getByRole('radio', { name: /Office/ }).check();
  await expect(summary).toContainText('₹180.00');
  await expect(summary).toContainText('₹205.00');
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Thank you! Your order has been placed.' })).toBeVisible();
  expect(state.posts[0].quoteHash).toBe(hashes[2]);
  expect(state.posts[0].addressId).toBe(2);
});

test('lost response recovers receipt after reload without placing twice', async ({ page }) => {
  const state = await setup(page, { failure: 'network' }); await page.goto('/checkout');
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Retry order' })).toBeEnabled();
  await page.reload();
  await expect(page.getByText('ORD-000012', { exact: true })).toBeVisible();
  expect(state.posts).toHaveLength(1);
});

test('retry after an uncertain response keeps the same order reference', async ({ page }) => {
  const state = await setup(page, { failure: 'network' }); await page.goto('/checkout');
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Retry order' })).toBeEnabled();
  await expect(page.getByRole('radio', { name: /Office/ })).toBeDisabled();
  await page.getByRole('button', { name: 'Retry order' }).click();
  await expect(page.getByText('ORD-000012', { exact: true })).toBeVisible();
  expect(state.posts).toHaveLength(2);
  expect(state.posts[1]).toEqual(state.posts[0]);
});

test('signing in on checkout waits for guest-cart merge before loading the summary', async ({ page }) => {
  await setup(page, { guest: true });
  let merged = false;
  await page.route('**/api/ecommerce/auth/challenge', r => r.fulfill({ json: { clientId: 'test', nonce: 'test', csrfToken: 'csrf' } }));
  await page.route('https://accounts.google.com/gsi/client', r => r.fulfill({ contentType: 'application/javascript', body:
    'window.google={accounts:{id:{initialize(o){window.loginOptions=o},renderButton(host){const b=document.createElement("button");b.textContent="Test Google";b.type="button";b.onclick=()=>window.loginOptions.callback({credential:"test"});host.append(b)}}}};' }));
  await page.route('**/api/ecommerce/auth/google', r => r.fulfill({ json: { requiresRegistration: false, customer } }));
  await page.route('**/api/ecommerce/cart/merge', async r => {
    await new Promise(resolve => setTimeout(resolve, 150));
    merged = true;
    await r.fulfill({ json: { items: [cartLine], subtotal: 25, totalQuantity: 2, stockAdjusted: false, csrfToken: 'csrf' } });
  });
  await page.route(/\/api\/ecommerce\/checkout(?:\?.*)?$/, async r => {
    expect(merged).toBe(true);
    await r.fulfill({ json: { quote, csrfToken: 'csrf' } });
  });
  await page.goto('/checkout');
  await expect(page.locator('.rbt-preloader')).toBeHidden();
  await page.locator('app-checkout > .rbt-component-area').getByRole('button', { name: 'Sign in with Google' }).click();
  await page.locator('#signinModal').getByRole('button', { name: 'Test Google' }).click();
  await expect(page.locator('#signinModal')).toContainText('Welcome, Anoop');
  await page.locator('#signinModal').getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.locator('.checkout-summary-line')).toContainText('API Shirt');
  await expect(page.getByRole('button', { name: 'Place order', exact: true })).toBeEnabled();
});

test('cart coupon savings carry into checkout and can be removed there',async({page})=>{
 await setup(page);let selected=false;
 const product={id:10,name:'API Shirt',code:'SHIRT',slug:'shirt',stockCount:10,files:[],categories:[],currentPrice:12.5};
 const cart=()=>({availableCoupons:[{name:'Your welcome gift',code:'SAVE5',discountKind:1,discountValue:5,minimumOrderAmount:20,maximumDiscount:null,expiresAt:null},{name:'Assigned offer',code:'508A6B807B606A15A2C7E2F682ADC86',discountKind:1,discountValue:100,minimumOrderAmount:1000,maximumDiscount:null,expiresAt:null}],items:[{product,quantity:2,lineTotal:25}],subtotal:25,totalAmount:selected?20:25,discountAmount:selected?5:0,couponCode:selected?'SAVE5':null,totalQuantity:2,stockAdjusted:false,csrfToken:'csrf'});
 await page.route('**/api/ecommerce/cart**',async r=>{if(r.request().url().endsWith('/coupon')){expect(r.request().headers()['x-storefront-csrf']).toBe('csrf');if(r.request().method()==='POST'){if(r.request().postDataJSON().code!=='SAVE5')return r.fulfill({status:400,json:{message:'Coupon is expired'}});selected=true;}else selected=false;}return r.fulfill({json:cart()});});
 await page.route(/\/api\/ecommerce\/checkout(?:\?.*)?$/,r=>r.fulfill({json:{quote:{...quote,subtotal:25,totalAmount:selected?20:25,discountAmount:selected?5:0,couponCode:selected?'SAVE5':null},csrfToken:'csrf'}}));
 await page.goto('/cart');const control=page.locator('app-cart .rbt-cart-page app-cart-coupon');await control.getByLabel('Coupon code',{exact:true}).fill('BAD');await control.getByRole('button',{name:'Apply',exact:true}).click();await expect(control.getByRole('alert')).toContainText('expired');
 await expect(control.locator('.coupon-details')).not.toContainText(['Your welcome gift','Assigned offer']);await control.screenshot({path:'test-results/coupon-cards.png'});expect(await control.locator('.rbt-coupon').nth(1).evaluate(element=>element.getBoundingClientRect().height)).toBeLessThan(150);await control.getByRole('button',{name:'Use coupon',exact:true}).first().click();await expect(control).toContainText('You save');await page.goto('/checkout');
 const summary=page.locator('app-checkout .rbt-sidebar-cart.sticky-top');await expect(summary).toContainText('Coupon (SAVE5)');await expect(summary.locator('strong').last()).toContainText('20.00');await summary.getByRole('button',{name:'Remove',exact:true}).click();await expect(summary).not.toContainText('Coupon (SAVE5)');await expect(summary.locator('strong').last()).toContainText('25.00');
});
