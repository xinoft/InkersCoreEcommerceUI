import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Subject, catchError, map, of, startWith, switchMap } from 'rxjs';
import { CustomerAuthService } from '../../shared/services/customer-auth.service';
import { ProductReviewsService } from '../../shared/services/product-reviews.service';
import { ProductReviewPage, ReviewSummary } from '../../shared/models/product-review';

type ReviewState = { data: ProductReviewPage | null; loading: boolean; error: string };

/** Presents approved reviews and an owned purchase-gated form using Angular's escaped text bindings. */
@Component({ selector: 'app-product-reviews', standalone: true, imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './product-reviews.component.html', styleUrl: './product-reviews.component.css', changeDetection: ChangeDetectionStrategy.OnPush })
export class ProductReviewsComponent {
  readonly productId = input.required<number>();
  readonly summary = output<ReviewSummary>();
  readonly auth = inject(CustomerAuthService);
  private readonly api = inject(ProductReviewsService);
  private readonly destroy = inject(DestroyRef);
  private readonly refresh = new Subject<number>();
  private readonly identity = computed(() => ({ product: this.productId(), customer: this.auth.customer()?.id }));
  readonly state = toSignal(toObservable(this.identity).pipe(switchMap(identity => this.refresh.pipe(
    startWith(1), switchMap(page => this.read(identity.product, page))))), { initialValue: { data: null, loading: true, error: '' } as ReviewState });
  readonly submitting = signal(false);
  readonly editing = signal(false);
  readonly message = signal('');
  rating = 5; title = ''; comment = '';
  readonly stars = [1, 2, 3, 4, 5];
  readonly states = ['', 'Pending approval', 'Approved', 'Rejected'];
  /** Updates the summary without sharing a customer's private draft with parent views. */
  constructor() {
    void this.auth.restoreSession();
    effect(() => this.publishSummary());
    effect(() => { this.identity(); this.editing.set(false); this.message.set(''); });
  }
  /** Emits only aggregate/public state after each read. */
  private publishSummary(): void {
    const data = this.state().data;
    this.summary.emit({ enabled: data?.isEnabled ?? null, count: data?.totalCount ?? 0, average: data?.averageRating ?? 0 });
  }
  /** Cancels obsolete product/account requests and distinguishes loading failures from an empty review list. */
  private read(productId: number, page: number) {
    return this.api.read(productId, page).pipe(
      map(data => ({ data, loading: false, error: '' } as ReviewState)),
      catchError(() => of({ data: null, loading: false, error: 'Reviews could not be loaded. Please retry.' } as ReviewState)),
      startWith({ data: null, loading: true, error: '' } as ReviewState));
  }
  /** Uses server pagination without changing the current product route. */
  load(page = 1): void { if (!this.submitting()) this.refresh.next(page); }
  /** Prefills only the current customer's own versioned review. */
  edit(): void {
    const own = this.state().data?.ownReview;
    this.rating = own?.rating ?? 5; this.title = own?.title ?? ''; this.comment = own?.comment ?? '';
    this.message.set(''); this.editing.set(true);
  }
  /** Requires bounded nonempty content before asking the API to recheck the purchase and feature switch. */
  get valid(): boolean { return this.rating >= 1 && this.rating <= 5 && !!this.title.trim() && !!this.comment.trim() && this.title.length <= 120 && this.comment.length <= 2000; }
  /** Sends a session-bound write and never repurposes a response after product or account navigation. */
  submit(): void {
    const data = this.state().data;
    if (!this.canSubmit(data)) return;
    this.send(this.identity(), data);
  }
  /** Guards both browser validation and the server-provided session/purchase state. */
  private canSubmit(data: ProductReviewPage | null): data is ProductReviewPage {
    return !this.submitting() && !!data?.canReview && !!data.csrfToken && this.valid;
  }
  /** Keeps write callbacks scoped to the identity that submitted the form. */
  private send(identity: { product: number; customer: number | undefined }, data: ProductReviewPage): void {
    this.startSubmission();
    this.api.submit(identity.product, this.content(data), data.csrfToken!)
      .pipe(takeUntilDestroyed(this.destroy)).subscribe({
        next: () => this.saved(identity), error: error => this.failed(identity, error),
      });
  }
  /** Sets the local write state before sending a request. */
  private startSubmission(): void { this.submitting.set(true); this.message.set(''); }
  /** Constructs bounded customer-authored values and the last server version. */
  private content(data: ProductReviewPage) {
    return { rating: this.rating, title: this.title.trim(), comment: this.comment.trim(), version: data.ownReview?.version ?? null };
  }
  /** Reloads authoritative pending status after the API accepts a submission. */
  private saved(identity: { product: number; customer: number | undefined }): void {
    this.submitting.set(false);
    if (this.identity() !== identity) return;
    this.editing.set(false); this.message.set('Your review was submitted for approval.'); this.load();
  }
  /** Preserves the draft on failure and shows safe validation feedback. */
  private failed(identity: { product: number; customer: number | undefined }, error: HttpErrorResponse): void {
    this.submitting.set(false);
    if (this.identity() !== identity) return;
    this.message.set(error.error?.message || 'Unable to submit your review. Please retry.');
  }
}
