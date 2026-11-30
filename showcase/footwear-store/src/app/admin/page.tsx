import type { Metadata } from 'next';
import Link from 'next/link';
import { requireStaff } from '@/lib/auth';
import { query, queryOne } from '@/db/client';
import { formatMoney } from '@/lib/money';

export const metadata: Metadata = { title: 'Dashboard' };

export default async function AdminDashboardPage() {
  const session = await requireStaff();

  const [revenue, orders, customers, products, lowStock, sales, recentOrders, activity] =
    await Promise.all([
      queryOne<{ total: string }>(
        'app_service',
        `SELECT COALESCE(SUM(grand_total),0)::text AS total FROM orders
          WHERE status NOT IN ('cancelled','refunded')`,
      ),
      queryOne<{ count: string }>('app_service', 'SELECT COUNT(*)::text AS count FROM orders'),
      queryOne<{ count: string }>(
        'app_service',
        `SELECT COUNT(*)::text AS count FROM profiles p
          JOIN user_roles ur ON ur.user_id = p.id JOIN roles r ON r.id = ur.role_id
         WHERE r.code = 'customer'`,
      ),
      queryOne<{ count: string }>(
        'app_service',
        `SELECT COUNT(*)::text AS count FROM products WHERE status = 'active'`,
      ),
      query<{
        sku: string;
        productName: string;
        colorName: string;
        sizeLabel: string;
        onHand: number;
        reserved: number;
        reorderPoint: number;
      }>(
        'app_service',
        `SELECT v.sku, p.name AS "productName", v.color_name AS "colorName",
                v.size_label AS "sizeLabel", i.on_hand AS "onHand", i.reserved AS "reserved",
                i.reorder_point AS "reorderPoint"
           FROM inventory i
           JOIN product_variants v ON v.id = i.variant_id
           JOIN products p ON p.id = v.product_id
          WHERE (i.on_hand - i.reserved) <= i.reorder_point
          ORDER BY (i.on_hand - i.reserved), p.name LIMIT 8`,
      ),
      query<{ day: string; total: number; orders: number }>(
        'app_service',
        `SELECT to_char(d.day, 'Mon DD') AS day,
                COALESCE(SUM(o.grand_total),0)::int AS total,
                COUNT(o.id)::int AS orders
           FROM generate_series(current_date - interval '13 days', current_date, interval '1 day') d(day)
           LEFT JOIN orders o ON o.created_at::date = d.day::date AND o.status <> 'cancelled'
          GROUP BY d.day ORDER BY d.day`,
      ),
      query<{
        id: string;
        orderNumber: string;
        email: string;
        status: string;
        grandTotal: number;
        createdAt: string;
      }>(
        'app_service',
        `SELECT id, order_number AS "orderNumber", email, status,
                grand_total AS "grandTotal", to_char(created_at, 'YYYY-MM-DD HH24:MI') AS "createdAt"
           FROM orders ORDER BY created_at DESC LIMIT 8`,
      ),
      query<{
        action: string;
        entityType: string;
        actorEmail: string | null;
        createdAt: string;
      }>(
        'app_service',
        `SELECT action, entity_type AS "entityType", actor_email AS "actorEmail",
                to_char(created_at, 'YYYY-MM-DD HH24:MI') AS "createdAt"
           FROM audit_logs ORDER BY created_at DESC LIMIT 10`,
      ),
    ]);

  const maxDaily = Math.max(1, ...sales.map((s) => s.total));

  return (
    <div>
      <header className="mb-8">
        <h1 className="text-2xl font-bold text-ink">Dashboard</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Signed in as {session.email} · {session.roles.join(', ')}
        </p>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Revenue', value: formatMoney(Number(revenue?.total ?? 0)), href: '/admin/orders' },
          { label: 'Orders', value: orders?.count ?? '0', href: '/admin/orders' },
          { label: 'Customers', value: customers?.count ?? '0', href: '/admin/customers' },
          { label: 'Active products', value: products?.count ?? '0', href: '/admin/products' },
        ].map((stat) => (
          <Link
            key={stat.label}
            href={stat.href}
            className="rounded-2xl border border-line bg-surface-raised p-5 transition-colors hover:border-ink"
          >
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-muted">
              {stat.label}
            </p>
            <p className="mt-2 font-display text-2xl font-bold text-ink">{stat.value}</p>
          </Link>
        ))}
      </section>

      <section className="mt-8 rounded-2xl border border-line bg-surface-raised p-6">
        <h2 className="font-display text-lg font-bold text-ink">Sales, last 14 days</h2>
        <div className="mt-6 flex h-48 items-end gap-1.5" role="img" aria-label="Daily sales for the last fourteen days">
          {sales.map((day) => (
            <div key={day.day} className="flex flex-1 flex-col items-center gap-1.5">
              <div
                className="w-full rounded-t bg-accent/80"
                style={{ height: `${Math.max(3, (day.total / maxDaily) * 150)}px` }}
                title={`${day.day}: ${formatMoney(day.total)} across ${day.orders} order(s)`}
              />
              <span className="text-[9px] text-ink-muted">{day.day}</span>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs text-ink-muted">
          Highest day {formatMoney(Math.max(0, ...sales.map((s) => s.total)))} · lowest{' '}
          {formatMoney(Math.min(...sales.map((s) => s.total)))}
        </p>
      </section>

      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        <section className="rounded-2xl border border-line bg-surface-raised p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-ink">Recent orders</h2>
            <Link href="/admin/orders" className="text-sm font-semibold text-accent hover:underline">
              All orders
            </Link>
          </div>
          {recentOrders.length === 0 ? (
            <p className="mt-4 text-sm text-ink-muted">No orders yet.</p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {recentOrders.map((order) => (
                <li key={order.id} className="flex items-center justify-between gap-3 text-sm">
                  <Link
                    href={`/admin/orders/${order.id}`}
                    className="font-semibold text-ink hover:text-accent"
                  >
                    {order.orderNumber}
                  </Link>
                  <span className="min-w-0 flex-1 truncate text-xs text-ink-muted">{order.email}</span>
                  <span className="rounded-pill bg-surface-sunken px-2.5 py-0.5 text-xs font-bold capitalize text-ink">
                    {order.status}
                  </span>
                  <span className="w-20 text-right font-semibold text-ink">
                    {formatMoney(order.grandTotal)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-line bg-surface-raised p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-ink">Low stock</h2>
            <Link href="/admin/inventory" className="text-sm font-semibold text-accent hover:underline">
              Inventory
            </Link>
          </div>
          {lowStock.length === 0 ? (
            <p className="mt-4 text-sm text-ink-muted">Nothing is below its reorder point.</p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {lowStock.map((row) => (
                <li key={row.sku} className="flex items-center justify-between gap-3 text-sm">
                  <span className="min-w-0 flex-1 truncate text-ink-body">
                    {row.productName} — {row.colorName}, {row.sizeLabel}
                  </span>
                  <span className="rounded-pill bg-danger-soft px-2.5 py-0.5 text-xs font-bold text-danger">
                    {row.onHand - row.reserved} left
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="mt-6 rounded-2xl border border-line bg-surface-raised p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-ink">Recent activity</h2>
          <Link href="/admin/audit" className="text-sm font-semibold text-accent hover:underline">
            Audit log
          </Link>
        </div>
        {activity.length === 0 ? (
          <p className="mt-4 text-sm text-ink-muted">No activity recorded yet.</p>
        ) : (
          <ul className="mt-4 space-y-2 text-sm">
            {activity.map((row, index) => (
              <li key={index} className="flex items-center justify-between gap-3">
                <span className="min-w-0 flex-1 truncate text-ink-body">
                  <span className="font-semibold text-ink">{row.action}</span> · {row.entityType}
                </span>
                <span className="hidden text-xs text-ink-muted sm:inline">{row.actorEmail}</span>
                <span className="shrink-0 text-xs text-ink-muted">{row.createdAt}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
