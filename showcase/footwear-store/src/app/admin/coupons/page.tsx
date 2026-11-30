import type { Metadata } from 'next';
import { requireStaff, dbContextFor } from '@/lib/auth';
import { query } from '@/db/client';
import { formatMoney } from '@/lib/money';
import { saveCouponAction, toggleCouponStatusAction } from '@/app/actions/admin';
import { CouponForm } from '@/components/admin/coupon-form';

export const metadata: Metadata = { title: 'Coupons' };

export default async function AdminCouponsPage() {
  const session = await requireStaff('marketing.write');
  const { role, ctx } = dbContextFor(session);

  const coupons = await query<{
    id: string;
    code: string;
    description: string | null;
    discountType: string;
    discountValue: number;
    minSubtotal: number;
    maxDiscount: number | null;
    usageLimit: number | null;
    usedCount: number;
    expiresAt: string | null;
    status: string;
  }>(
    role,
    `SELECT id, code, description, discount_type AS "discountType",
            discount_value AS "discountValue", min_subtotal AS "minSubtotal",
            max_discount AS "maxDiscount", usage_limit AS "usageLimit",
            used_count AS "usedCount",
            to_char(expires_at, 'YYYY-MM-DD') AS "expiresAt", status
       FROM coupons ORDER BY created_at DESC`,
    [],
    ctx,
  );

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-ink">Coupons</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Discount codes are re-validated against the live subtotal at checkout.
        </p>
      </header>

      <div className="overflow-x-auto rounded-2xl border border-line bg-surface-raised">
        <table className="w-full min-w-[860px] text-left text-sm">
          <caption className="sr-only">Coupons</caption>
          <thead className="border-b border-line bg-surface-sunken">
            <tr>
              {['Code', 'Type', 'Value', 'Minimum', 'Used', 'Expires', 'Status', ''].map((h) => (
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
            {coupons.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-ink-muted">
                  No coupons yet.
                </td>
              </tr>
            )}
            {coupons.map((coupon) => (
              <tr key={coupon.id} className="border-b border-line last:border-0">
                <td className="px-4 py-3">
                  <span className="font-mono font-bold text-ink">{coupon.code}</span>
                  {coupon.description && (
                    <span className="block text-xs text-ink-muted">{coupon.description}</span>
                  )}
                </td>
                <td className="px-4 py-3 capitalize text-ink-body">
                  {coupon.discountType.replace('_', ' ')}
                </td>
                <td className="px-4 py-3 font-semibold text-ink">
                  {coupon.discountType === 'percentage'
                    ? `${coupon.discountValue}%`
                    : coupon.discountType === 'free_shipping'
                      ? 'Free shipping'
                      : formatMoney(coupon.discountValue)}
                </td>
                <td className="px-4 py-3 text-ink-body">{formatMoney(coupon.minSubtotal)}</td>
                <td className="px-4 py-3 text-ink-body">
                  {coupon.usedCount}
                  {coupon.usageLimit ? ` / ${coupon.usageLimit}` : ''}
                </td>
                <td className="px-4 py-3 text-ink-body">{coupon.expiresAt ?? '—'}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-pill px-2.5 py-0.5 text-xs font-bold capitalize ${
                      coupon.status === 'active'
                        ? 'bg-success-soft text-success'
                        : 'bg-surface-sunken text-ink-muted'
                    }`}
                  >
                    {coupon.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <form action={toggleCouponStatusAction}>
                    <input type="hidden" name="id" value={coupon.id} />
                    <button type="submit" className="text-xs font-semibold text-accent hover:underline">
                      {coupon.status === 'active' ? 'Deactivate' : 'Activate'}
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="mt-6 rounded-2xl border border-line bg-surface-raised p-6">
        <h2 className="font-display text-lg font-bold text-ink">Create a coupon</h2>
        <CouponForm />
      </section>
    </div>
  );
}
