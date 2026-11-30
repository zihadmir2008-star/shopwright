import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireStaff, dbContextFor } from '@/lib/auth';
import { query, queryOne } from '@/db/client';
import { formatMoney } from '@/lib/money';
import { refundOrderAction, updateOrderStatusAction } from '@/app/actions/admin';

export const metadata: Metadata = { title: 'Order detail' };

const STATUSES = ['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'];

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireStaff('orders.read');
  const { role, ctx } = dbContextFor(session);
  const { id } = await params;

  const order = await queryOne<{
    id: string;
    orderNumber: string;
    email: string;
    status: string;
    paymentStatus: string;
    subtotal: number;
    discountTotal: number;
    shippingTotal: number;
    taxTotal: number;
    grandTotal: number;
    shippingName: string;
    shippingPhone: string;
    shippingAddress: Record<string, string>;
    userId: string | null;
    createdAt: string;
  }>(
    role,
    `SELECT id, order_number AS "orderNumber", email, status,
            payment_status AS "paymentStatus", subtotal,
            discount_total AS "discountTotal", shipping_total AS "shippingTotal",
            tax_total AS "taxTotal", grand_total AS "grandTotal",
            shipping_name AS "shippingName", shipping_phone AS "shippingPhone",
            shipping_address AS "shippingAddress", user_id AS "userId",
            to_char(created_at, 'YYYY-MM-DD HH24:MI') AS "createdAt"
       FROM orders WHERE id = $1`,
    [id],
    ctx,
  );

  if (!order) notFound();

  const [items, events, payments] = await Promise.all([
    query<{
      name: string;
      colorName: string;
      sizeLabel: string;
      sku: string;
      quantity: number;
      unitPrice: number;
      lineTotal: number;
    }>(
      role,
      `SELECT name, color_name AS "colorName", size_label AS "sizeLabel", sku,
              quantity, unit_price AS "unitPrice", line_total AS "lineTotal"
         FROM order_items WHERE order_id = $1`,
      [id],
      ctx,
    ),
    query<{ status: string; note: string | null; actorEmail: string | null; createdAt: string }>(
      role,
      `SELECT oe.status, oe.note, p.email AS "actorEmail",
              to_char(oe.created_at, 'YYYY-MM-DD HH24:MI') AS "createdAt"
         FROM order_events oe LEFT JOIN profiles p ON p.id = oe.actor_id
        WHERE oe.order_id = $1 ORDER BY oe.created_at`,
      [id],
      ctx,
    ),
    query<{
      provider: string;
      providerRef: string | null;
      amount: number;
      status: string;
      method: string;
    }>(
      role,
      `SELECT provider, provider_ref AS "providerRef", amount, status, method
         FROM payments WHERE order_id = $1`,
      [id],
      ctx,
    ),
  ]);

  const address = order.shippingAddress ?? {};
  const canWrite = session.permissions.includes('orders.write');

  return (
    <div>
      <Link href="/admin/orders" className="text-sm font-semibold text-accent hover:underline">
        ← All orders
      </Link>

      <header className="mb-6 mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">Order {order.orderNumber}</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {order.email} · placed {order.createdAt}
          </p>
        </div>
        <span className="rounded-pill bg-surface-sunken px-3 py-1.5 text-xs font-bold capitalize text-ink">
          {order.status}
        </span>
      </header>

      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-line bg-surface-raised p-6">
            <h2 className="font-display text-lg font-bold text-ink">Items</h2>
            <ul className="mt-4 space-y-3">
              {items.map((item, index) => (
                <li key={`${item.sku}-${index}`} className="flex justify-between gap-4 text-sm">
                  <span className="text-ink-body">
                    <span className="font-semibold text-ink">{item.name}</span> — {item.colorName},
                    size {item.sizeLabel} × {item.quantity}
                    <span className="block font-mono text-xs text-ink-muted">{item.sku}</span>
                  </span>
                  <span className="shrink-0 font-semibold text-ink">{formatMoney(item.lineTotal)}</span>
                </li>
              ))}
            </ul>

            <dl className="mt-5 space-y-2 border-t border-line pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink-body">Subtotal</dt>
                <dd className="font-semibold text-ink">{formatMoney(order.subtotal)}</dd>
              </div>
              {order.discountTotal > 0 && (
                <div className="flex justify-between text-success">
                  <dt>Discount</dt>
                  <dd className="font-semibold">−{formatMoney(order.discountTotal)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-ink-body">Shipping</dt>
                <dd className="font-semibold text-ink">
                  {order.shippingTotal === 0 ? 'Free' : formatMoney(order.shippingTotal)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-body">Tax</dt>
                <dd className="font-semibold text-ink">{formatMoney(order.taxTotal)}</dd>
              </div>
              <div className="flex justify-between border-t border-line pt-3 text-base">
                <dt className="font-bold text-ink">Total</dt>
                <dd className="font-bold text-ink">{formatMoney(order.grandTotal)}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl border border-line bg-surface-raised p-6">
            <h2 className="font-display text-lg font-bold text-ink">Timeline</h2>
            <ol className="mt-4 space-y-3">
              {events.map((event, index) => (
                <li key={index} className="flex gap-4 text-sm">
                  <span className="w-28 shrink-0 text-xs text-ink-muted">{event.createdAt}</span>
                  <span>
                    <span className="font-semibold capitalize text-ink">{event.status}</span>
                    {event.note && <span className="block text-ink-body">{event.note}</span>}
                    {event.actorEmail && (
                      <span className="block text-xs text-ink-muted">by {event.actorEmail}</span>
                    )}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="space-y-6">
          {canWrite && (
            <section className="rounded-2xl border border-line bg-surface-raised p-6">
              <h2 className="font-display text-base font-bold text-ink">Update status</h2>
              <form action={updateOrderStatusAction} className="mt-4 space-y-3">
                <input type="hidden" name="orderId" value={order.id} />
                <div>
                  <label htmlFor="status" className="field-label">
                    New status
                  </label>
                  <select id="status" name="status" defaultValue={order.status} className="field-input">
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="note" className="field-label">
                    Note
                  </label>
                  <input id="note" name="note" className="field-input" placeholder="Optional" />
                </div>
                <button type="submit" className="btn btn-primary w-full">
                  Save status
                </button>
              </form>

              <form action={refundOrderAction} className="mt-4 border-t border-line pt-4">
                <input type="hidden" name="orderId" value={order.id} />
                <button
                  type="submit"
                  className="btn btn-secondary w-full text-danger"
                  disabled={order.paymentStatus === 'refunded'}
                >
                  {order.paymentStatus === 'refunded' ? 'Already refunded' : 'Record a refund'}
                </button>
              </form>
            </section>
          )}

          <section className="rounded-2xl border border-line bg-surface-raised p-6">
            <h2 className="font-display text-base font-bold text-ink">Shipping to</h2>
            <address className="mt-3 text-sm not-italic leading-relaxed text-ink-body">
              {order.shippingName}
              <br />
              {order.shippingPhone}
              <br />
              {String(address.line1 ?? '')}
              {address.line2 ? (
                <>
                  <br />
                  {address.line2}
                </>
              ) : null}
              <br />
              {String(address.city ?? '')}
              {address.region ? `, ${address.region}` : ''} {String(address.postalCode ?? '')}
              <br />
              {String(address.country ?? '')}
            </address>
            {order.userId ? (
              <p className="mt-3 text-xs text-ink-muted">Registered customer.</p>
            ) : (
              <p className="mt-3 text-xs text-ink-muted">Guest checkout.</p>
            )}
          </section>

          <section className="rounded-2xl border border-line bg-surface-raised p-6">
            <h2 className="font-display text-base font-bold text-ink">Payments</h2>
            {payments.length === 0 ? (
              <p className="mt-2 text-sm text-ink-muted">No payment record.</p>
            ) : (
              <ul className="mt-3 space-y-3 text-sm">
                {payments.map((payment, index) => (
                  <li key={index}>
                    <div className="flex justify-between">
                      <span className="text-ink-body">Provider</span>
                      <span className="font-semibold capitalize text-ink">{payment.provider}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-body">Status</span>
                      <span className="font-semibold capitalize text-ink">{payment.status}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-body">Amount</span>
                      <span className="font-semibold text-ink">{formatMoney(payment.amount)}</span>
                    </div>
                    {payment.providerRef && (
                      <div className="flex justify-between">
                        <span className="text-ink-body">Reference</span>
                        <span className="font-mono text-xs text-ink-muted">{payment.providerRef}</span>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
