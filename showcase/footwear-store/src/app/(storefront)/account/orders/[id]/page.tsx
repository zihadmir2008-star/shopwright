import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { query, queryOne } from '@/db/client';
import { formatMoney } from '@/lib/money';

export const metadata = { title: 'Order details' };

export default async function AccountOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSession();
  if (!session) return null;

  const ctx = { userId: session.userId, appRole: 'customer' };

  // The RLS policy scopes this to the signed-in customer's own orders, so a
  // customer cannot read another customer's order by guessing its id.
  const order = await queryOne<{
    id: string;
    orderNumber: string;
    status: string;
    paymentStatus: string;
    subtotal: number;
    discountTotal: number;
    shippingTotal: number;
    taxTotal: number;
    grandTotal: number;
    shippingName: string;
    shippingAddress: Record<string, string>;
    createdAt: string;
  }>(
    'app_customer',
    `SELECT id, order_number AS "orderNumber", status,
            payment_status AS "paymentStatus", subtotal,
            discount_total AS "discountTotal", shipping_total AS "shippingTotal",
            tax_total AS "taxTotal", grand_total AS "grandTotal",
            shipping_name AS "shippingName", shipping_address AS "shippingAddress",
            to_char(created_at, 'YYYY-MM-DD HH24:MI') AS "createdAt"
       FROM orders WHERE id = $1`,
    [id],
    ctx,
  );

  if (!order) notFound();

  const [items, events, payment] = await Promise.all([
    query<{
      name: string;
      colorName: string;
      sizeLabel: string;
      sku: string;
      quantity: number;
      unitPrice: number;
      lineTotal: number;
    }>(
      'app_customer',
      `SELECT name, color_name AS "colorName", size_label AS "sizeLabel", sku,
              quantity, unit_price AS "unitPrice", line_total AS "lineTotal"
         FROM order_items WHERE order_id = $1`,
      [id],
      ctx,
    ),
    query<{ status: string; note: string | null; createdAt: string }>(
      'app_customer',
      `SELECT status, note, to_char(created_at, 'YYYY-MM-DD HH24:MI') AS "createdAt"
         FROM order_events WHERE order_id = $1 ORDER BY created_at`,
      [id],
      ctx,
    ),
    queryOne<{ provider: string; providerRef: string | null; amount: number; status: string }>(
      'app_customer',
      `SELECT provider, provider_ref AS "providerRef", amount, status
         FROM payments WHERE order_id = $1 LIMIT 1`,
      [id],
      ctx,
    ),
  ]);

  const address = order.shippingAddress ?? {};

  return (
    <div>
      <Link href="/account/orders" className="text-sm font-semibold text-accent hover:underline">
        ← All orders
      </Link>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <h2 className="font-display text-xl font-bold text-ink">Order {order.orderNumber}</h2>
        <span className="rounded-pill bg-surface-sunken px-3 py-1.5 text-xs font-bold capitalize text-ink">
          {order.status}
        </span>
      </div>
      <p className="mt-1 text-sm text-ink-muted">Placed {order.createdAt}</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-line bg-surface-raised p-6">
            <h3 className="font-display text-base font-bold text-ink">Items</h3>
            <ul className="mt-4 space-y-3">
              {items.map((item, index) => (
                <li key={`${item.sku}-${index}`} className="flex justify-between gap-4 text-sm">
                  <span className="text-ink-body">
                    <span className="font-semibold text-ink">{item.name}</span> — {item.colorName},
                    size {item.sizeLabel} × {item.quantity}
                  </span>
                  <span className="shrink-0 font-semibold text-ink">
                    {formatMoney(item.lineTotal)}
                  </span>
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
            <h3 className="font-display text-base font-bold text-ink">Progress</h3>
            <ol className="mt-4 space-y-3">
              {events.map((event, index) => (
                <li key={index} className="flex gap-4 text-sm">
                  <span className="w-28 shrink-0 text-xs text-ink-muted">{event.createdAt}</span>
                  <span>
                    <span className="font-semibold capitalize text-ink">{event.status}</span>
                    {event.note && <span className="block text-ink-muted">{event.note}</span>}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="space-y-6">
          <section className="rounded-2xl border border-line p-6">
            <h3 className="font-display text-base font-bold text-ink">Shipping to</h3>
            <address className="mt-3 text-sm not-italic leading-relaxed text-ink-body">
              {order.shippingName}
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
          </section>

          <section className="rounded-2xl border border-line p-6">
            <h3 className="font-display text-base font-bold text-ink">Payment</h3>
            {payment ? (
              <dl className="mt-3 space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-ink-body">Provider</dt>
                  <dd className="font-semibold capitalize text-ink">{payment.provider}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-ink-body">Status</dt>
                  <dd className="font-semibold capitalize text-ink">{payment.status}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-ink-body">Amount</dt>
                  <dd className="font-semibold text-ink">{formatMoney(payment.amount)}</dd>
                </div>
                {payment.providerRef && (
                  <div className="flex justify-between">
                    <dt className="text-ink-body">Reference</dt>
                    <dd className="font-mono text-xs text-ink-muted">{payment.providerRef}</dd>
                  </div>
                )}
              </dl>
            ) : (
              <p className="mt-2 text-sm text-ink-muted">No payment record.</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
