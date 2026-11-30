import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { queryOne, query } from '@/db/client';
import { getSession } from '@/lib/auth';
import { formatMoney } from '@/lib/money';

export const metadata: Metadata = {
  title: 'Order confirmed',
  description: 'Your CAIRN & CO. order has been placed.',
};

export default async function OrderConfirmationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSession();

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
    shippingAddress: Record<string, string>;
    createdAt: string;
    userId: string | null;
  }>(
    'app_service',
    `SELECT id, order_number AS "orderNumber", email, status,
            payment_status AS "paymentStatus", subtotal,
            discount_total AS "discountTotal", shipping_total AS "shippingTotal",
            tax_total AS "taxTotal", grand_total AS "grandTotal",
            shipping_name AS "shippingName", shipping_address AS "shippingAddress",
            to_char(created_at, 'YYYY-MM-DD HH24:MI') AS "createdAt", user_id AS "userId"
       FROM orders WHERE id = $1`,
    [id],
  );

  if (!order) notFound();

  // A signed-in customer may only see their own order.
  if (session && order.userId && order.userId !== session.userId) notFound();

  const items = await query<{
    name: string;
    colorName: string;
    sizeLabel: string;
    sku: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    imageUrl: string | null;
  }>(
    'app_service',
    `SELECT name, color_name AS "colorName", size_label AS "sizeLabel", sku,
            quantity, unit_price AS "unitPrice", line_total AS "lineTotal", image_url AS "imageUrl"
       FROM order_items WHERE order_id = $1`,
    [id],
  );

  const events = await query<{ status: string; note: string | null; createdAt: string }>(
    'app_service',
    `SELECT status, note, to_char(created_at, 'YYYY-MM-DD HH24:MI') AS "createdAt"
       FROM order_events WHERE order_id = $1 ORDER BY created_at`,
    [id],
  );

  const address = order.shippingAddress ?? {};

  return (
    <div className="container-page py-10 md:py-16">
      <div className="mx-auto max-w-3xl">
        <div className="rounded-3xl border border-line bg-surface-raised p-8 text-center md:p-12">
          <p className="inline-flex items-center gap-2 rounded-pill bg-success-soft px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-success">
            Order confirmed
          </p>
          <h1 className="mt-5 text-balance">Thank you — your order is in.</h1>
          <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-ink-body">
            We have your order and a confirmation is on its way to{' '}
            <span className="font-semibold text-ink">{order.email}</span>. Orders placed before 14:00
            on a working day ship the same day.
          </p>
          <p className="mt-6 font-display text-2xl font-bold text-ink">
            Order {order.orderNumber}
          </p>
        </div>

        <div className="mt-8 rounded-2xl border border-line bg-surface-raised p-6">
          <h2 className="font-display text-lg font-bold text-ink">What you ordered</h2>
          <ul className="mt-4 space-y-3">
            {items.map((item, index) => (
              <li key={`${item.sku}-${index}`} className="flex justify-between gap-4 text-sm">
                <span className="text-ink-body">
                  <span className="font-semibold text-ink">{item.name}</span> — {item.colorName}, size{' '}
                  {item.sizeLabel} × {item.quantity}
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
              <dt className="font-bold text-ink">Total paid</dt>
              <dd className="font-bold text-ink">{formatMoney(order.grandTotal)}</dd>
            </div>
          </dl>

          <p className="mt-4 rounded-xl bg-accent-soft p-3 text-xs text-ink-body">
            <strong>Test payment adapter.</strong> No payment provider credentials are configured in
            this environment, so this order was recorded against the labelled test adapter. No card
            was collected and no money moved.
          </p>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-line p-6">
            <h2 className="font-display text-base font-bold text-ink">Shipping to</h2>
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
          </div>

          <div className="rounded-2xl border border-line p-6">
            <h2 className="font-display text-base font-bold text-ink">Progress</h2>
            <ol className="mt-3 space-y-2 text-sm">
              {events.map((event, index) => (
                <li key={index} className="flex justify-between gap-3">
                  <span className="font-semibold capitalize text-ink">{event.status}</span>
                  <span className="text-xs text-ink-muted">{event.createdAt}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/shop" className="btn btn-primary">
            Keep shopping
          </Link>
          {session && (
            <Link href="/account/orders" className="btn btn-secondary">
              View your orders
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
