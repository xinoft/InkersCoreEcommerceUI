import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { timeout } from 'rxjs';
import { ProductReviewPage } from '../models/product-review';

/** Reads private/no-store review pages and sends only content with a session-bound CSRF token. */
@Injectable({ providedIn: 'root' })
export class ProductReviewsService {
  private readonly http = inject(HttpClient);
  /** Reads one fixed-size page with server-owned purchase eligibility. */
  read(productId: number, page: number) {
    return this.http.get<ProductReviewPage>(this.url(productId), { params: { page } }).pipe(timeout(15000));
  }
  /** Creates or edits the customer's single review without accepting approval or ownership input. */
  submit(productId: number, content: { rating: number; title: string; comment: string; version: string | null }, csrf: string) {
    return this.http.post<void>(this.url(productId), content, { headers: { 'X-Storefront-CSRF': csrf } }).pipe(timeout(15000));
  }
  /** Keeps all review requests scoped to an exact product. */
  private url(productId: number): string { return '/api/ecommerce/products/' + productId + '/reviews'; }
}
