import type { Metadata } from 'next';
import Link from 'next/link';
import { requireStaff, dbContextFor } from '@/lib/auth';
import { query } from '@/db/client';
import { formatMoney } from '@/lib/money';

export const metadata: Metadata = { title: 'Customers' };

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireStaff('customers.read');
  const { role, ctx } = dbContextFor(session);
  const params = await searchParams;
  const q = typeof params.q === 'string' ? params.q.trim() : '';

  const customers = await query<{
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    phone: string | null;
    isActive: boolean;
    roles: string;
    orderCount: number;
    totalSpent: number;
    createdAt: string;
  }>(
    role,
    `SELECT p.id, p.email, p.first_name AS "firstName", p.last_name AS "lastName",
            p.phone, p.is_active AS "isActive",
            to_char(p.created_at, 'YYYY-MM-DD') AS "createdAt",
            COALESCE((SELECT string_agg(r.code, ', ') FROM user_roles ur
                        JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = p.id), '') AS roles,
            (SELECT COUNT(*)::int FROM orders o WHERE o.user_id = p.id) AS "orderCount",
            (SELECT COALESCE(SUM(o.grand_total),0)::int FROM orders o
              WHERE o.user_id = p.id AND o.status <> 'cancelled') AS "totalSpent"
       FROM profiles p
      WHERE ($1 = '' OR p.email ILIKE '%' || $1 || '%'
             OR p.first_name ILIKE '%' || $1 || '%' OR p.last_name ILIKE '%' || $1 || '%')
      ORDER BY p.created_at DESC LIMIT 100`,
    [q],
    ctx,
  );

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">Customers</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {customers.length} customer{customers.length === 1 ? '' : 's'} visible to your role
          </p>
        </div>
        <form method="get" className="flex gap-2">
          <label htmlFor="q" className="sr-only">
            Search customers
          </label>
          <input
            id="q"
            name="q"
            defaultValue={q}
            placeholder="Search name or email"
            className="field-input w-64"
          />
          <button type="submit" className="btn btn-secondary">
            Search
          </button>
        </form>
      </header>

      <div className="overflow-x-auto rounded-2xl border border-line bg-surface-raised">
        <table className="w-full min-w-[820px] text-left text-sm">
          <caption className="sr-only">Customers</caption>
          <thead className="border-b border-line bg-surface-sunken">
            <tr>
              {['Customer', 'Email', 'Roles', 'Orders', 'Spent', 'Joined', 'Status'].map((h) => (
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
            {customers.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-ink-muted">
                  No customers match that search.
                </td>
              </tr>
            )}
            {customers.map((customer) => (
              <tr key={customer.id} className="border-b border-line last:border-0">
                <td className="px-4 py-3 font-semibold text-ink">
                  {customer.firstName} {customer.lastName}
                  {customer.phone && (
                    <span className="block text-xs font-normal text-ink-muted">{customer.phone}</span>
                  )}
                </td>
                <td className="px-4 py-3 text-ink-body">{customer.email}</td>
                <td className="px-4 py-3 text-xs capitalize text-ink-body">
                  {customer.roles || 'customer'}
                </td>
                <td className="px-4 py-3 text-ink-body">{customer.orderCount}</td>
                <td className="px-4 py-3 font-semibold text-ink">{formatMoney(customer.totalSpent)}</td>
                <td className="px-4 py-3 text-ink-body">{customer.createdAt}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-pill px-2.5 py-0.5 text-xs font-bold ${
                      customer.isActive ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger'
                    }`}
                  >
                    {customer.isActive ? 'active' : 'closed'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
