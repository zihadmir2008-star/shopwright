import { StateMessage } from '@/components/state-message';

export type Review = {
  id: string;
  productSlug: string;
  author: string;
  rating: number;
  body: string;
  createdAt: string;
};

/**
 * The reviews for a product.
 *
 * They come from the `reviews` table once the database is connected. The
 * published ones are readable by anyone; the rest are staff-only.
 */
const REVIEWS: readonly Review[] = [];

function averageRating(reviews: readonly Review[]): number {
  if (reviews.length === 0) return 0;
  const total = reviews.reduce((sum, review) => sum + review.rating, 0);
  return Math.round((total / reviews.length) * 10) / 10;
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((star) => (
        <svg
          key={star}
          viewBox="0 0 20 20"
          className={star <= rating ? 'h-4 w-4 fill-current' : 'h-4 w-4 fill-none stroke-current'}
          strokeWidth="1.5"
        >
          <path d="m10 2.5 2.3 4.7 5.2.8-3.8 3.7.9 5.2-4.6-2.5-4.6 2.5.9-5.2L2.5 8l5.2-.8L10 2.5Z" strokeLinejoin="round" />
        </svg>
      ))}
    </span>
  );
}

/**
 * The reviews section.
 *
 * When there are no reviews it says so. An empty reviews section that looks
 * like a broken one is worse than an honest "no reviews yet".
 */
export function Reviews({ productSlug }: { productSlug: string }) {
  const reviews = REVIEWS.filter((review) => review.productSlug === productSlug);

  if (reviews.length === 0) {
    return (
      <section aria-labelledby="reviews-heading" className="mt-10 border-t border-black/10 pt-6">
        <h2 id="reviews-heading" className="font-heading text-xl">
          Reviews
        </h2>
        <div className="mt-4">
          <StateMessage
            tone="empty"
            title="No reviews yet"
            description="Nobody has written about this piece yet. If you have it, say how it wears — the first review is the one that helps most."
            action={
              <a
                href="/contact"
                className="inline-flex min-h-11 items-center justify-center rounded-md border border-black/20 px-5 text-sm"
              >
                Write the first review
              </a>
            }
          />
        </div>
      </section>
    );
  }

  const average = averageRating(reviews);

  return (
    <section aria-labelledby="reviews-heading" className="mt-10 border-t border-black/10 pt-6">
      <h2 id="reviews-heading" className="font-heading text-xl">
        Reviews
      </h2>
      <p className="mt-1 text-sm text-black/70">
        {average} out of 5, from {reviews.length} {reviews.length === 1 ? 'review' : 'reviews'}.
      </p>
      <ul className="mt-4 space-y-4">
        {reviews.map((review) => (
          <li key={review.id} className="rounded-lg border border-black/10 bg-white p-5">
            <div className="flex items-center gap-3">
              <Stars rating={review.rating} />
              <span className="text-sm text-black/70">{review.author}</span>
            </div>
            <p className="mt-2 text-sm">{review.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
