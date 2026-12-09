import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Injectable, afterNextRender, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { NavigationEnd, Router } from '@angular/router';
import { catchError, distinctUntilChanged, filter, map, of, switchMap, tap, timeout } from 'rxjs';
import { seoFallback, seoJson } from '../models/seo-defaults';

export interface StorefrontSeoMetadata {
  title: string; description: string; canonicalUrl: string; robots: string; siteName: string;
  imageUrl: string; ogType: string; googleVerification: string; structuredData: string; statusCode: number;
}
/** Owns route metadata centrally, cancelling stale reads and removing metadata from previous pages. */
@Injectable({ providedIn: 'root' })
export class StorefrontSeoService {
  private readonly router = inject(Router);
  private readonly http = inject(HttpClient);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);
  private initialServerContent = !!this.document.getElementById('storefront-seo-content');

  constructor() {
    afterNextRender(() => this.document.getElementById('storefront-seo-content')?.remove());
    this.router.events.pipe(filter(event => event instanceof NavigationEnd), map(() => this.router.url.split('#')[0]),
      distinctUntilChanged(), tap(url => this.prepare(url)), switchMap(url => this.read(url)))
      .subscribe(value => { if (value) this.apply(value); });
  }
  /** Keeps server-supplied initial metadata, then applies safe branded defaults between later navigations. */
  private prepare(url: string): void {
    if (this.initialServerContent) { this.initialServerContent = false; return; }
    this.apply(seoFallback(url));
  }
  /** Metadata failures never block browsing and never restore a previous product's tags. */
  private read(url: string) {
    return this.http.get<StorefrontSeoMetadata>('/api/ecommerce/seo/metadata', { params: { url } })
      .pipe(timeout(8000), catchError(() => of(null)));
  }
  /** Updates unique head tags and removes absent optional fields instead of leaving stale values behind. */
  private apply(value: StorefrontSeoMetadata): void {
    this.basics(value);
    this.canonical(value.canonicalUrl);
    this.social(value);
    this.structured(value.structuredData);
  }
  /** Writes the browser title and standard search-engine fields as one owned group. */
  private basics(value: StorefrontSeoMetadata): void {
    this.title.setTitle(value.title);
    this.named('description', value.description); this.named('robots', value.robots);
    this.named('google-site-verification', value.googleVerification);
  }
  /** Uses the same title, description and canonical URL in browser and social previews. */
  private social(value: StorefrontSeoMetadata): void {
    for (const [key, content] of Object.entries({ 'og:title': value.title, 'og:description': value.description,
      'og:url': value.canonicalUrl, 'og:type': value.ogType, 'og:site_name': value.siteName, 'og:image': value.imageUrl, 'og:locale': 'en_IN' }))
      this.property(key, content);
    this.twitter(value);
  }
  /** Keeps Twitter preview fields synchronized with Open Graph. */
  private twitter(value: StorefrontSeoMetadata): void {
    this.named('twitter:card', value.imageUrl ? 'summary_large_image' : 'summary');
    this.named('twitter:title', value.title); this.named('twitter:description', value.description); this.named('twitter:image', value.imageUrl);
  }
  /** Removes duplicate canonical links before creating the one authoritative public URL. */
  private canonical(url: string): void {
    this.document.querySelectorAll('link[rel="canonical"]').forEach(link => link.remove());
    if (!url) return;
    this.document.head.appendChild(Object.assign(this.document.createElement('link'), { rel: 'canonical', href: url }));
  }
  /** Writes JSON as text, never executable HTML supplied through configuration. */
  private structured(value: string): void {
    this.document.getElementById('storefront-structured-data')?.remove();
    if (!value || value === '[]') return;
    const json = seoJson(value);
    if (json) this.jsonScript(json);
  }
  /** Inserts a validated JSON-LD node without using innerHTML. */
  private jsonScript(json: string): void {
    const script = Object.assign(this.document.createElement('script'), {
      id: 'storefront-structured-data', type: 'application/ld+json', textContent: json,
    });
    this.document.head.appendChild(script);
  }
  /** Replaces or removes a named meta tag. */
  private named(name: string, content: string): void {
    this.meta.removeTag(`name="${name}"`);
    if (content) this.meta.addTag({ name, content });
  }
  /** Replaces or removes an Open Graph property. */
  private property(property: string, content: string): void {
    this.meta.removeTag(`property="${property}"`);
    if (content) this.meta.addTag({ property, content });
  }
}
