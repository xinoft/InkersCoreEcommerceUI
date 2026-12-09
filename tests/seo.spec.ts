import { test, expect } from '@playwright/test';
import { mockCart } from './mock-cart';

test('admin metadata replaces template defaults and stays correct across public and private navigation', async ({ page }) => {
  await mockCart(page, []);
  await page.route('**/api/ecommerce/auth/me', route => route.fulfill({ status: 401 }));
  await page.route('**/api/ecommerce/categories', route => route.fulfill({ json: [] }));
  await page.route('**/api/ecommerce/seo/metadata?**', route => {
    const target = new URL(route.request().url()).searchParams.get('url') || '/';
    const privatePage = target.startsWith('/account');
    const title = privatePage ? 'My account | Hugzy Weaves' : target.startsWith('/policies') ? 'Our store policies | Hugzy Weaves' : 'Contact our weaving store';
    return route.fulfill({ json: { title, description: 'Configured description for ' + target, canonicalUrl: 'https://hugzy.in' + target.split('?')[0],
      robots: privatePage ? 'noindex,follow' : 'index,follow', siteName: 'Hugzy Weaves', imageUrl: target === '/contact' ? 'https://hugzy.in/share.jpg' : '',
      ogType: 'website', googleVerification: 'test-verification', structuredData: privatePage ? '[]' : '[{"@type":"Organization","name":"Hugzy Weaves"}]', statusCode: 200 } });
  });
  await page.goto('/contact');
  await expect(page).toHaveTitle('Contact our weaving store');
  await expect(page.locator('head meta[name="description"]')).toHaveAttribute('content', 'Configured description for /contact');
  await expect(page.locator('head meta[property="og:image"]')).toHaveAttribute('content', 'https://hugzy.in/share.jpg');
  await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute('href', 'https://hugzy.in/contact');
  await page.locator('footer').getByRole('link', { name: 'Privacy Policy', exact: true }).click();
  await expect(page).toHaveTitle('Our store policies | Hugzy Weaves');
  await expect(page.locator('head meta[property="og:image"]')).toHaveCount(0);
  await expect(page.locator('head link[rel="canonical"]')).toHaveCount(1);
  await page.goto('/account');
  await expect(page.locator('head meta[name="robots"]')).toHaveAttribute('content', 'noindex,follow');
  await expect(page.locator('#storefront-structured-data')).toHaveCount(0);
  await expect(page.locator('head meta[name="description"]')).not.toHaveAttribute('content', /Unimart|Bootstrap/);
});
