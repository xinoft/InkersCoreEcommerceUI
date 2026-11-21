import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { CustomerAuthService } from './customer-auth.service';
import { StorefrontProduct } from '../models/storefront-product';

export interface WishlistLine { productId: number; name: string; savedPrice: number | null; addedAt: string; product: StorefrontProduct | null; priceChanged: boolean; }
interface WishlistResponse { items: WishlistLine[]; csrfToken: string; }

/** Owns customer-specific wishlist state and never persists another account's data in browser storage. */
@Injectable({ providedIn: 'root' })
export class WishlistService {
  readonly auth = inject(CustomerAuthService);
  private readonly http = inject(HttpClient);
  private readonly base = '/api/ecommerce/wishlist';
  private csrf = '';
  private version = 0;
  readonly items = signal<WishlistLine[]>([]);
  readonly busy = signal(false);
  readonly message = signal('');
  readonly changes = computed(() => this.items().filter(x => x.priceChanged).length);

  constructor() {
    effect(() => {
      const customer = this.auth.customer();
      untracked(() => {
      this.version++; this.items.set([]); this.csrf = ''; this.busy.set(false); this.message.set('');
      if (customer) void this.refresh();
      });
    });
    void this.auth.restoreSession();
  }

  /** Reports whether a product is saved for the current customer. */
  contains(id: number): boolean { return this.items().some(x => x.productId === id); }

  /** Refreshes current prices; account changes invalidate late responses. */
  async refresh(): Promise<void> {
    if (!this.auth.customer() || this.busy()) return;
    await this.request('GET', '');
  }

  /** Adds once or removes a product after ensuring a current authenticated CSRF token. */
  async change(productId: number, remove = false): Promise<boolean> {
    if (!this.auth.customer()) { this.message.set('Please sign in to save products to your wishlist.'); return false; }
    if (this.busy()) return false;
    if (!this.csrf) await this.refresh();
    if (!this.csrf || !this.auth.customer()) return false;
    return this.request(remove ? 'DELETE' : 'POST', '/items/' + productId);
  }

  /** Serializes writes and clears busy state on both errors and completion. */
  private async request(method: string, path: string): Promise<boolean> {
    const version = ++this.version;
    this.busy.set(true); this.message.set('');
    try {
      const result = await firstValueFrom(this.http.request<WishlistResponse>(method, this.base + path,
        { headers: { 'X-Storefront-CSRF': this.csrf } }).pipe(timeout(15000)));
      if (version !== this.version) return false;
      this.items.set(result.items); this.csrf = result.csrfToken; return true;
    } catch (error) {
      if (version === this.version) this.failed(error as HttpErrorResponse);
      return false;
    } finally { if (version === this.version) this.busy.set(false); }
  }

  /** Drops sensitive data on session expiry while preserving retry feedback for transient failures. */
  private failed(error: HttpErrorResponse): void {
    if (error.status === 401) { this.items.set([]); this.csrf = ''; this.auth.customer.set(null); }
    this.message.set(error.error?.message || 'Unable to update your wishlist. Please sign in or retry.');
  }
}
