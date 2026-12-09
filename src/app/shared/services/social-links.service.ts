import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, timeout } from 'rxjs';
import { ECOMMERCE_API_URL } from './ecommerce-categories.service';

export interface SocialLink { platform: string; url: string; label: string; icon: string; }
const PLATFORMS = [
  { platform: 'x', label: 'X', icon: 'fa-x-twitter' },
  { platform: 'youtube', label: 'YouTube', icon: 'fa-youtube' },
  { platform: 'facebook', label: 'Facebook', icon: 'fa-facebook' },
  { platform: 'whatsapp', label: 'WhatsApp', icon: 'fa-whatsapp' },
  { platform: 'instagram', label: 'Instagram', icon: 'fa-instagram' },
  { platform: 'telegram', label: 'Telegram', icon: 'fa-telegram' }
];

/** Shares configured destinations across the footer and mobile menu, with empty fallback on failure. */
@Injectable({ providedIn: 'root' })
export class SocialLinksService {
  private readonly http = inject(HttpClient);
  private readonly api = inject(ECOMMERCE_API_URL);
  readonly links = toSignal(this.http.get<unknown>(this.api + '/social-links').pipe(
    timeout(15000), map(response => this.readLinks(response)), catchError(() => of([] as SocialLink[]))), { initialValue: [] as SocialLink[] });

  /** Renders known platforms once, in the established order, with safe destinations only. */
  private readLinks(response: unknown): SocialLink[] {
    if (!Array.isArray(response)) return [];
    return PLATFORMS.flatMap(platform => {
      const item = response.find(link => link?.platform === platform.platform && this.safeUrl(link?.url));
      return item ? [{ ...platform, url: item.url }] : [];
    });
  }

  /** Prevents malformed links and executable schemes from reaching rendered anchors. */
  private safeUrl(value: unknown): boolean {
    if (typeof value !== 'string') return false;
    try { return value.length <= 1000 && this.secure(new URL(value)); }
    catch { return false; }
  }

  /** Allows ordinary HTTPS destinations without embedded credentials or alternate ports. */
  private secure(url: URL): boolean { return url.protocol === 'https:' && !url.username && !url.password && !url.port; }
}
