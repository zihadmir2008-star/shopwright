import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { query } from '@/db/client';
import { formatMoney } from '@/lib/money';
import { toggleWishlistAction } from '@/app/actions/account';

export const metadata: Metadata = {
  title: 'Your wishlist',
  description: 'Pairs you have saved for later.',
};

export default async function WishlistPage() {
  const session = await getSession();
  if (!session) redirect('/login?next=%2Fwishlist');

  const ctx = { userId: session.userId, appRole: 'customer' };

  const items = await query<{
    productId: string;
    slug: string;
    name: string;
    subtitle: string | null;
    price: number;
    compareAt: number | null;
    imageUrl: string;
    ratingAvg: number;
    ratingCount: number;
    availableSizes: string[];
  }>(
    'app_customer',
    `SELECT wi.product_id AS "productId", p.slug, p.name, p.subtitle,
            p.base_price AS price, p.compare_at AS "compareAt",
            p.rating_avg::float8 AS "ratingAvg", p.rating_count AS "ratingCount",
            COALESCE((SELECT pi.url FROM product_images pi WHERE pi.product_id = p.id
                       ORDER BY pi.sort_order LIMIT 1), '/products/placeholder.svg') AS "imageUrl",
            COALESCE((SELECT ARRAY_AGG(v.size_label ORDER BY v.size_sort) FROM product_variants v
                       WHERE v.product_id = p.id AND v.is_active
                         AND EXISTS (SELECT 1 FROM inventory i WHERE i.variant_id = v.id
                                      AND (i.on_hand - i.reserved) > 0)), '{}') AS "availableSizes"
       FROM wishlist_items wi
       JOIN wishlists w ON w.id = wi.wishlist_id
       JOIN products p ON p.id = wi.product_id
      WHERE w.user_id = $1 AND p.status = 'active'
      ORDER BY wi.created_at DESC`,
    [ctx.userId],
    ctx,
  );

  return (
    <div className="container-page py-10 md:py-14">
      <nav aria-label="Breadcrumb" className="mb-6 text-sm font-bold text-ink">
        <ol className="flex items-center gap-2">
          <li>
            <Link href="/" className="text-ink-muted hover:text-accent">
              Home
            </Link>
          </li>
          <li aria-hidden="true" className="text-ink-muted">
            /
          </li>
          <li className="text-ink">Wishlist</li>
        </ol>
      </nav>

      <header className="mb-8">
        <h1>Your wishlist</h1>
        <p className="mt-2 text-sm text-ink-muted">
          {items.length} {items.length === 1 ? 'pair' : 'pairs'} saved
        </p>
      </header>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line-strong bg-surface-raised px-6 py-16 text-center">
          <h2 className="font-display text-xl font-bold text-ink">Nothing saved yet</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-ink-body">
            Save a pair while you are browsing and it will wait for you here.
          </p>
          <Link href="/shop" className="btn btn-primary mt-6">
            Shop the range
          </Link>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
          {items.map((item) => (
            <li key={item.productId} className="group">
              <div className="relative aspect-square overflow-hidden rounded-xl bg-surface-raised">
                <Link
                  href={`/product/${item.slug}`}
                  className="relative block h-full w-full"
                  aria-label={item.name}
                >
                  <Image
                    src={item.imageUrl}
                    alt={`${item.name} side profile`}
                    fill
                    sizes="(max-width: 768px) 45vw, 240px"
                    className="object-contain p-6 transition-transform duration-500 ease-[var(--ease-out-soft)] group-hover:scale-[1.04]"
                  />
                </Link>
                <form
                  action={toggleWishlistAction}
                  className="absolute right-3 top-3 z-10"
                >
                  <input type="hidden" name="productId" value={item.productId} />
                  <button
                    type="submit"
                    aria-label={`Remove ${item.name} from your wishlist`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-pill bg-surface-raised text-ink shadow-sm transition-colors hover:bg-danger hover:text-white"
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path d="m6 6 12 12M18 6 6 18" strokeLinecap="round" />
                    </svg>
                  </button>
                </form>
              </div>

              <h2 className="mt-4 text-[15px] font-normal leading-snug text-ink">
                <Link href={`/product/${item.slug}`} className="hover:text-accent">
                  {item.name}
                </Link>
              </h2>
              <p className="mt-1 flex items-baseline gap-2">
                <span className="text-[15px] font-bold text-ink">{formatMoney(item.price)}</span>
                {item.compareAt && item.compareAt > item.price && (
                  <span className="text-[13px] text-ink-muted line-through">
                    {formatMoney(item.compareAt)}
                  </span>
                )}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                {item.availableSizes.length > 0
                  ? `Sizes ${item.availableSizes.join(', ')} in stock`
                  : 'Currently sold out'}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
