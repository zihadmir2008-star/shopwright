import type { Metadata } from 'next';
import Link from 'next/link';
import { requireStaff, dbContextFor } from '@/lib/auth';
import { query } from '@/db/client';
import { formatMoney } from '@/lib/money';

export const metadata: Metadata = { title: 'Orders' };

const STATUSES = ['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'];

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireStaff('orders.read');
  const { role, ctx } = dbContextFor(session);
  const params = await searchParams;
  const status = typeof params.status === 'string' ? params.status : '';
  const filter = STATUSES.includes(status) ? status : '';

  const orders = await query<{
    id: string;
    orderNumber: string;
    email: string;
    status: string;
    paymentStatus: string;
    grandTotal: number;
    itemCount: number;
    createdAt: string;
  }>(
    role,
    `SELECT o.id, o.order_number AS "orderNumber", o.email, o.status,
            o.payment_status AS "paymentStatus", o.grand_total AS "grandTotal",
            (SELECT COUNT(*)::int FROM order_items oi WHERE oi.order_id = o.id) AS "itemCount",
            to_char(o.created_at, 'YYYY-MM-DD HH24:MI') AS "createdAt"
       FROM orders o
      WHERE ($1 = '' OR o.status = $1::order_status)
      ORDER BY o.created_at DESC LIMIT 100`,
    [filter],
    ctx,
  );

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-ink">Orders</h1>
        <p className="mt-1 text-sm text-ink-muted">
          {orders.length} order{orders.length === 1 ? '' : 's'} visible to your role.
        </p>
      </header>

      <nav className="mb-5 flex flex-wrap gap-2" aria-label="Filter by status">
        <Link
          href="/admin/orders"
          className={`rounded-pill border px-3 py-1.5 text-xs font-bold uppercase tracking-wider ${
            filter === '' ? 'border-ink bg-ink text-ink-inverse' : 'border-line text-ink-body'
          }`}
        >
          All
        </Link>
        {STATUSES.map((s) => (
          <Link
            key={s}
            href={`/admin/orders?status=${s}`}
            className={`rounded-pill border px-3 py-1.5 text-xs font-bold uppercase tracking-wider ${
              filter === s ? 'border-ink bg-ink text-ink-inverse' : 'border-line text-ink-body'
            }`}
          >
            {s}
          </Link>
        ))}
      </nav>

      <div className="overflow-x-auto rounded-2xl border border-line bg-surface-raised">
        <table className="w-full min-w-[760px] text-left text-sm">
          <caption className="sr-only">Orders</caption>
          <thead className="border-b border-line bg-surface-sunken">
            <tr>
              {['Order', 'Date', 'Customer', 'Items', 'Payment', 'Status', 'Total'].map((h) => (
                <th
                  key={h}
                  scope="col"
                  className="px-4 py-3 text-[11px] font-bold uppercase tracking-[0.12em] text-ink-muted"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {orders.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-ink-muted">
                  No orders match this filter.
                </td>
              </tr>
            )}
            {orders.map((order) => (
              <tr key={order.id} className="border-b border-line last:border-0">
                <td className="px-4 py-3">
                  <Link href={`/admin/orders/${order.id}`} className="font-semibold text-ink hover:text-accent">
                    {order.orderNumber}
                  </Link>
                </td>
                <td className="px-4 py-3 text-ink-body">{order.createdAt}</td>
                <td className="px-4 py-3 text-ink-body">{order.email}</td>
                <td className="px-4 py-3 text-ink-body">{order.itemCount}</td>
                <td className="px-4 py-3 capitalize text-ink-body">{order.paymentStatus}</td>
                <td className="px-4 py-3">
                  <span className="rounded-pill bg-surface-sunken px-2.5 py-0.5 text-xs font-bold capitalize text-ink">
                    {order.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-right font-semibold text-ink">
                  {formatMoney(order.grandTotal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
