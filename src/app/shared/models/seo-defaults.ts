import type { StorefrontSeoMetadata } from '../services/storefront-seo.service';

const TITLES: Record<string, string> = {
  '/': 'Hugzy Weaves | Sarees & Weaves', '/home': 'Hugzy Weaves | Sarees & Weaves',
  '/products': 'Shop sarees | Hugzy Weaves', '/contact': 'Contact us | Hugzy Weaves', '/policies': 'Store policies | Hugzy Weaves',
};
/** Provides safe temporary metadata when a configuration request fails or a new route starts loading. */
export function seoFallback(url: string): StorefrontSeoMetadata {
  return { title: TITLES[url.split('?')[0]] || 'Hugzy Weaves', description: 'Explore sarees and weaves from Hugzy Weaves.',
    canonicalUrl: '', robots: 'noindex,follow', siteName: 'Hugzy Weaves', imageUrl: '', ogType: 'website', googleVerification: '', structuredData: '[]', statusCode: 200 };
}
/** Validates JSON without treating it as executable markup. */
export function seoJson(value: string): string {
  try { return JSON.stringify(JSON.parse(value)); } catch { return ''; }
}
