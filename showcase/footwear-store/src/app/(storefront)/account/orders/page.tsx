import Link from 'next/link';
import { getSession } from '@/lib/auth';
import { query } from '@/db/client';
import { formatMoney } from '@/lib/money';

export const metadata = { title: 'Your orders' };

export default async function AccountOrdersPage() {
  const session = await getSession();
  if (!session) return null;

  const ctx = { userId: session.userId, appRole: 'customer' };

  const orders = await query<{
    id: string;
    orderNumber: string;
    status: string;
    paymentStatus: string;
    grandTotal: number;
    createdAt: string;
    itemCount: number;
    firstItem: string | null;
  }>(
    'app_customer',
    `SELECT o.id, o.order_number AS "orderNumber", o.status,
            o.payment_status AS "paymentStatus", o.grand_total AS "grandTotal",
            to_char(o.created_at, 'YYYY-MM-DD') AS "createdAt",
            (SELECT COUNT(*)::int FROM order_items oi WHERE oi.order_id = o.id) AS "itemCount",
            (SELECT oi.name FROM order_items oi WHERE oi.order_id = o.id LIMIT 1) AS "firstItem"
       FROM orders o WHERE o.user_id = $1 ORDER BY o.created_at DESC`,
    [ctx.userId],
    ctx,
  );

  return (
    <div>
      <h2 className="font-display text-xl font-bold text-ink">Order history</h2>

      {orders.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-line-strong bg-surface-raised px-6 py-12 text-center">
          <p className="text-sm text-ink-body">No orders yet.</p>
          <Link href="/shop" className="btn btn-secondary mt-5">
            Shop the range
          </Link>
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-line bg-surface-raised">
          <table className="w-full min-w-[640px] text-left text-sm">
            <caption className="sr-only">Your orders</caption>
            <thead className="border-b border-line bg-surface-sunken">
              <tr>
                <th scope="col" className="px-5 py-3 text-xs font-bold uppercase tracking-[0.12em] text-ink-muted">
                  Order
                </th>
                <th scope="col" className="px-5 py-3 text-xs font-bold uppercase tracking-[0.12em] text-ink-muted">
                  Date
                </th>
                <th scope="col" className="px-5 py-3 text-xs font-bold uppercase tracking-[0.12em] text-ink-muted">
                  Items
                </th>
                <th scope="col" className="px-5 py-3 text-xs font-bold uppercase tracking-[0.12em] text-ink-muted">
                  Status
                </th>
                <th scope="col" className="px-5 py-3 text-right text-xs font-bold uppercase tracking-[0.12em] text-ink-muted">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id} className="border-b border-line last:border-0">
                  <td className="px-5 py-4">
                    <Link
                      href={`/account/orders/${order.id}`}
                      className="font-semibold text-ink hover:text-accent"
                    >
                      {order.orderNumber}
                    </Link>
                    {order.firstItem && (
                      <span className="block text-xs text-ink-muted">{order.firstItem}</span>
                    )}
                  </td>
                  <td className="px-5 py-4 text-ink-body">{order.createdAt}</td>
                  <td className="px-5 py-4 text-ink-body">{order.itemCount}</td>
                  <td className="px-5 py-4">
                    <span className="rounded-pill bg-surface-sunken px-3 py-1 text-xs font-bold capitalize text-ink">
                      {order.status}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-right font-semibold text-ink">
                    {formatMoney(order.grandTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
