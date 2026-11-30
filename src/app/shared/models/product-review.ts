/** Public review content excludes account identifiers and staff-only metadata. */
export interface PublicReview { id: number; author: string; rating: number; title: string; comment: string; createdAt: string; }
export interface OwnReview { rating: number; title: string; comment: string; status: number; reason: string | null; version: string; }
export interface ProductReviewPage {
  isEnabled: boolean; canReview: boolean; ownReview: OwnReview | null; items: PublicReview[];
  totalCount: number; averageRating: number; page: number; pageSize: number; csrfToken: string | null;
}
export interface ReviewSummary { enabled: boolean | null; count: number; average: number; }
