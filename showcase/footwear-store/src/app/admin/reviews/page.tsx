import type { Metadata } from 'next';
import { requireStaff, dbContextFor } from '@/lib/auth';
import { query } from '@/db/client';
import { moderateReviewAction } from '@/app/actions/admin';

export const metadata: Metadata = { title: 'Reviews' };

export default async function AdminReviewsPage() {
  const session = await requireStaff('reviews.moderate');
  const { role, ctx } = dbContextFor(session);

  const reviews = await query<{
    id: string;
    authorName: string;
    rating: number;
    title: string | null;
    body: string;
    status: string;
    productName: string;
    createdAt: string;
  }>(
    role,
    `SELECT r.id, r.author_name AS "authorName", r.rating, r.title, r.body, r.status,
            p.name AS "productName", to_char(r.created_at, 'YYYY-MM-DD') AS "createdAt"
       FROM reviews r JOIN products p ON p.id = r.product_id
      ORDER BY r.created_at DESC LIMIT 100`,
    [],
    ctx,
  );

  const pending = reviews.filter((r) => r.status === 'pending').length;

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-ink">Reviews</h1>
        <p className="mt-1 text-sm text-ink-muted">
          {reviews.length} review{reviews.length === 1 ? '' : 's'} · {pending} awaiting moderation
        </p>
      </header>

      {reviews.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line-strong bg-surface-raised px-6 py-14 text-center text-sm text-ink-muted">
          No reviews yet.
        </div>
      ) : (
        <ul className="space-y-4">
          {reviews.map((review) => (
            <li key={review.id} className="rounded-2xl border border-line bg-surface-raised p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-semibold text-ink">{review.productName}</p>
                  <p className="text-sm text-ink-body">
                    {review.authorName} ·{' '}
                    <span aria-hidden="true" className="tracking-tight text-accent-bright">
                      {'★'.repeat(review.rating)}
                      <span className="text-ink-muted">{'★'.repeat(5 - review.rating)}</span>
                    </span>{' '}
                    · {review.createdAt}
                  </p>
                  {review.title && (
                    <p className="mt-2 font-display text-base font-bold text-ink">{review.title}</p>
                  )}
                  <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-body">{review.body}</p>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-2">
                  <span
                    className={`rounded-pill px-2.5 py-0.5 text-xs font-bold capitalize ${
                      review.status === 'published'
                        ? 'bg-success-soft text-success'
                        : review.status === 'rejected'
                          ? 'bg-danger-soft text-danger'
                          : 'bg-accent-soft text-accent'
                    }`}
                  >
                    {review.status}
                  </span>
                  <div className="flex gap-2">
                    {review.status !== 'published' && (
                      <form action={moderateReviewAction}>
                        <input type="hidden" name="id" value={review.id} />
                        <input type="hidden" name="status" value="published" />
                        <button type="submit" className="btn btn-secondary btn-sm">
                          Publish
                        </button>
                      </form>
                    )}
                    {review.status !== 'rejected' && (
                      <form action={moderateReviewAction}>
                        <input type="hidden" name="id" value={review.id} />
                        <input type="hidden" name="status" value="rejected" />
                        <button type="submit" className="btn btn-ghost btn-sm text-danger">
                          Reject
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
