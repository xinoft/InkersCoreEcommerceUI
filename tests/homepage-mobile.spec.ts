import { expect, Page, test } from '@playwright/test';
import { mockCart } from './mock-cart';

const videos = ['HtiC2xfb6us', 'Xv5NgMcgtw0', '6VOBrGy_Z4k', 'J-16DVDHxHE'];
const reels = ['DXZJAFND4L0', 'Cyl1tg_ouO6', 'DOddv-Yj_Od', 'DfPjEaUhnTU'];

async function openHomepage(page: Page): Promise<void> {
  await mockCart(page);
  await page.route('**/api/ecommerce/auth/me', route => route.fulfill({ status: 401 }));
  await page.route('**/api/ecommerce/categories', route => route.fulfill({ json: [] }));
  await page.route('**/api/ecommerce/search/context', route => route.fulfill({ json: {
    recent: ['cotton saree'], popular: ['kanchi'], products: [], isTrending: false, isSignedIn: false, csrfToken: 'test'
  } }));
  await page.route('**/api/ecommerce/homepage', route => route.fulfill({ json: {
    designId: 1, isCustomized: true, carouselEnabled: false, slides: [], headingStripEnabled: false,
    collection: { isEnabled: false }, recommendations: { isEnabled: false }, banners: { isEnabled: false },
    clearance: { isEnabled: false }, weeklyItem: { isEnabled: false }, lookbook: { isEnabled: false },
    topSelling: { isEnabled: false, tabs: [] }, youtubeShorts: { isEnabled: true, videoIds: videos },
    instagramReels: { isEnabled: true, videoIds: reels }
  } }));
  // Verify the storefront's layout independently of third-party video availability.
  await page.route('https://www.youtube.com/embed/**', route => route.fulfill({ contentType: 'text/html', body: 'Video' }));
  await page.route('https://www.instagram.com/reel/**', route => route.fulfill({ contentType: 'text/html', body: 'Reel' }));
  await page.goto('/home');
  await expect(page.locator('.rbt-preloader')).toBeHidden();
  await expect(page.locator('app-homepage-youtube-shorts iframe')).toHaveCount(4);
  await expect(page.locator('app-homepage-instagram-reels iframe')).toHaveCount(4);
}

for (const width of [320, 360, 390, 430]) {
  test(`mobile homepage header, search, videos and footer at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await openHomepage(page);
    const header = page.locator('.storefront-header-row');
    const headerHeight = await page.locator('.storefront-header .rbt-header-middle-one').boundingBox();
    expect(headerHeight!.height).toBeCloseTo(62, 0);
    const logo = await header.getByRole('link', { name: 'Home' }).boundingBox();
    const search = header.getByRole('button', { name: 'Search', exact: true });
    const searchBox = await search.boundingBox();
    const menu = await header.getByRole('button', { name: 'Open menu' }).boundingBox();
    expect(logo!.width).toBeGreaterThanOrEqual(84);
    expect(menu!.x + menu!.width).toBeLessThanOrEqual(logo!.x + 1);
    expect(logo!.x + logo!.width).toBeLessThanOrEqual(searchBox!.x + 1);
    expect(menu!.height).toBeGreaterThanOrEqual(44);
    expect(searchBox!.width).toBeGreaterThanOrEqual(44);
    for (const selector of ['[aria-label="Search"]', '[aria-label="Compare products"]', '[aria-label="Cart"]']) {
      const action = header.locator(selector);
      const button = await action.boundingBox();
      const icon = await action.locator('i').boundingBox();
      expect(Math.abs((icon!.y + icon!.height / 2) - (button!.y + button!.height / 2))).toBeLessThanOrEqual(1);
      expect(Math.abs((icon!.x + icon!.width / 2) - (button!.x + button!.width / 2))).toBeLessThanOrEqual(1);
      const visualSize = await action.evaluate(element => ({
        icon: getComputedStyle(element.querySelector('i')!).fontSize,
        background: getComputedStyle(element, '::after').width
      }));
      expect(visualSize.icon).toBe('18px');
      expect(visualSize.background).toBe('40px');
    }
    await search.click();
    const panel = page.locator('#storefront-search-panel');
    await expect(panel.getByText('Recent searches')).toBeVisible();
    const input = await panel.getByRole('searchbox').boundingBox();
    const submit = await panel.getByRole('button', { name: 'Search', exact: true }).boundingBox();
    expect(input!.height).toBeGreaterThanOrEqual(44);
    expect(submit!.height).toBeGreaterThanOrEqual(44);
    expect(input!.x + input!.width).toBeLessThanOrEqual(submit!.x + 1);
    await panel.getByRole('button', { name: 'Close product search' }).click();
    await expect(panel).not.toHaveClass(/active/);
    const shorts = page.locator('app-homepage-youtube-shorts');
    const frame = await shorts.locator('iframe').first().boundingBox();
    expect(frame!.height / frame!.width).toBeCloseTo(16 / 9, 1);
    for (const [selector, next, previous] of [
      ['app-homepage-youtube-shorts', 'Next YouTube Short', 'Previous YouTube Short'],
      ['app-homepage-instagram-reels', 'Next Instagram Reel', 'Previous Instagram Reel']
    ]) {
      const section = page.locator(selector);
      const track = section.locator('.mobile-video-track');
      const dimensions = await track.evaluate(element => ({ client: element.clientWidth, scroll: element.scrollWidth, snap: getComputedStyle(element).scrollSnapType }));
      expect(dimensions.scroll).toBeGreaterThan(dimensions.client);
      expect(dimensions.snap).toBe('x mandatory');
      const top = await section.locator('iframe').evaluateAll(frames => frames.map(frame => Math.round(frame.getBoundingClientRect().top)));
      expect(new Set(top).size).toBe(1);
      await section.getByRole('button', { name: next }).click();
      await expect.poll(() => track.evaluate(element => element.scrollLeft)).toBeGreaterThan(0);
      await section.getByRole('button', { name: previous }).click();
      await expect.poll(() => track.evaluate(element => element.scrollLeft)).toBeLessThan(2);
    }
    const contact = page.getByRole('button', { name: 'Contact Us', exact: true });
    const links = page.locator('#footer-contact-links');
    await expect(links).toBeHidden();
    await contact.click();
    await expect(contact).toHaveAttribute('aria-expanded', 'true');
    await expect(links).toBeVisible();
    await contact.click();
    await expect(links).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}

test('desktop preserves all four video columns, full footer links and existing header', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await openHomepage(page);
  await expect(page.getByRole('button', { name: 'Shop by Categories' })).toBeVisible();
  for (const selector of ['app-homepage-youtube-shorts', 'app-homepage-instagram-reels']) {
    const section = page.locator(selector);
    const positions = await section.locator('iframe').evaluateAll(frames => frames.map(frame => Math.round(frame.getBoundingClientRect().top)));
    expect(new Set(positions).size).toBe(1);
    await expect(section.locator('.mobile-video-controls')).toBeHidden();
  }
  await expect(page.locator('#footer-contact-links')).toBeVisible();
  await expect(page.locator('.mobile-footer-toggle').first()).toBeHidden();
  await page.locator('.search-trigger-active').click();
  await expect(page.locator('.mobile-search-close')).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1440);
});
