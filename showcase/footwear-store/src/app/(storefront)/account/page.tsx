import Link from 'next/link';
import { getSession } from '@/lib/auth';
import { query, queryOne } from '@/db/client';
import { formatMoney } from '@/lib/money';

export default async function AccountOverviewPage() {
  const session = await getSession();
  if (!session) return null;

  const ctx = { userId: session.userId, appRole: 'customer' };

  const [orders, addressCount, wishlistCount, spend] = await Promise.all([
    query<{
      id: string;
      orderNumber: string;
      status: string;
      grandTotal: number;
      createdAt: string;
      itemCount: number;
    }>(
      'app_customer',
      `SELECT o.id, o.order_number AS "orderNumber", o.status,
              o.grand_total AS "grandTotal",
              to_char(o.created_at, 'YYYY-MM-DD') AS "createdAt",
              (SELECT COUNT(*)::int FROM order_items oi WHERE oi.order_id = o.id) AS "itemCount"
         FROM orders o WHERE o.user_id = $1 ORDER BY o.created_at DESC LIMIT 5`,
      [ctx.userId],
      ctx,
    ),
    queryOne<{ count: string }>(
      'app_customer',
      'SELECT COUNT(*)::text AS count FROM addresses WHERE user_id = $1',
      [ctx.userId],
      ctx,
    ),
    queryOne<{ count: string }>(
      'app_customer',
      `SELECT COUNT(*)::text AS count FROM wishlist_items wi
         JOIN wishlists w ON w.id = wi.wishlist_id WHERE w.user_id = $1`,
      [ctx.userId],
      ctx,
    ),
    queryOne<{ total: string }>(
      'app_customer',
      `SELECT COALESCE(SUM(grand_total),0)::text AS total FROM orders
        WHERE user_id = $1 AND status NOT IN ('cancelled','refunded')`,
      [ctx.userId],
      ctx,
    ),
  ]);

  return (
    <div className="space-y-8">
      <section className="grid gap-4 sm:grid-cols-3">
        {[
          { label: 'Orders', value: String(orders.length), href: '/account/orders' },
          { label: 'Lifetime spend', value: formatMoney(Number(spend?.total ?? 0)), href: '/account/orders' },
          {
            label: 'Saved addresses',
            value: String(addressCount?.count ?? 0),
            href: '/account/addresses',
          },
        ].map((stat) => (
          <Link
            key={stat.label}
            href={stat.href}
            className="rounded-2xl border border-line bg-surface-raised p-6 transition-colors hover:border-ink"
          >
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-ink-muted">
              {stat.label}
            </p>
            <p className="mt-2 font-display text-3xl font-bold text-ink">{stat.value}</p>
          </Link>
        ))}
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-ink">Recent orders</h2>
          <Link href="/account/orders" className="text-sm font-semibold text-accent hover:underline">
            See all
          </Link>
        </div>

        {orders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line-strong bg-surface-raised px-6 py-12 text-center">
            <p className="text-sm text-ink-body">
              You have not ordered yet. When you do, your orders appear here.
            </p>
            <Link href="/shop" className="btn btn-secondary mt-5">
              Shop the range
            </Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {orders.map((order) => (
              <li key={order.id}>
                <Link
                  href={`/account/orders/${order.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface-raised p-5 transition-colors hover:border-ink"
                >
                  <span>
                    <span className="block font-semibold text-ink">{order.orderNumber}</span>
                    <span className="block text-xs text-ink-muted">
                      {order.createdAt} · {order.itemCount}{' '}
                      {order.itemCount === 1 ? 'pair' : 'pairs'}
                    </span>
                  </span>
                  <span className="flex items-center gap-4">
                    <span className="rounded-pill bg-surface-sunken px-3 py-1 text-xs font-bold capitalize text-ink">
                      {order.status}
                    </span>
                    <span className="font-semibold text-ink">{formatMoney(order.grandTotal)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-line bg-surface-raised p-6">
        <h2 className="font-display text-lg font-bold text-ink">Saved pairs</h2>
        <p className="mt-1.5 text-sm text-ink-body">
          {Number(wishlistCount?.count ?? 0)} pairs on your wishlist.{' '}
          <Link href="/wishlist" className="font-semibold text-accent hover:underline">
            View the wishlist
          </Link>
        </p>
      </section>
    </div>
  );
}
