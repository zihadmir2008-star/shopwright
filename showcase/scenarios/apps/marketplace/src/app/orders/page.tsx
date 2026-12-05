import Link from 'next/link';
import { MakerCard } from '@/components/MakerCard';
import { listBuyerOrderLines, listBuyerOrders } from '@/lib/ledger';
import { currentBuyer } from '@/lib/session';

export const metadata = { title: 'Your orders', robots: { index: false, follow: false } };

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ placed?: string }>;
}) {
  const { placed } = await searchParams;
  const buyer = await currentBuyer();

  if (!buyer) {
    return (
      <section className="mk-container pt-16">
        <h1 className="mk-display">Sign in to see your orders.</h1>
        <Link href="/checkout" className="mk-button mk-button-platform mt-8">
          Go to checkout
        </Link>
      </section>
    );
  }

  const orders = await listBuyerOrders(buyer.id);
  const withLines = await Promise.all(
    orders.map(async (order) => ({ order, lines: await listBuyerOrderLines(buyer.id, order.id) })),
  );

  return (
    <section className="mk-container pt-12">
      <p className="mk-eyebrow">Your orders</p>
      <h1 className="mk-display mt-4">Orders</h1>

      {placed ? (
        <p className="mk-panel mt-8 p-5" role="status">
          Order <span className="mk-ref text-[var(--color-platform)]">{placed}</span> was placed. It
          is split across its makers below, with the platform fee on each line.
        </p>
      ) : null}

      {orders.length === 0 ? (
        <p className="mt-8 text-[var(--color-ink-muted)]">No orders yet.</p>
      ) : (
        <div className="mt-10 grid gap-6">
          {withLines.map(({ order, lines }) => (
            <article key={order.id} className="mk-panel p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <span className="mk-ref text-[var(--color-platform)]">{order.reference}</span>
                  <span className="mk-eyebrow">{order.status}</span>
                  <span className="mk-price">
                    £{((order.total_cents - order.shipping_cents) / 100).toFixed(2)}
                  </span>
                </div>
                <ul className="mt-4 grid gap-3">
                  {lines.map((line) => (
                    <li key={line.id} className="flex flex-wrap justify-between gap-3 text-sm">
                      <span>
                        {line.title_snapshot}{' '}
                        <span className="mk-ref text-[var(--color-ink-muted)]">× {line.quantity}</span>
                        <span className="ml-2">
                          <MakerCard
                            shopName={line.shop_name}
                            makerSlug={line.shop_name.toLowerCase().replace(/[^a-z]+/g, '-')}
                            accent="#2f5d50"
                          />
                        </span>
                      </span>
                      <span className="mk-ref">
                        £{((line.unit_price_cents * line.quantity) / 100).toFixed(2)} · fee £
                        {(line.commission_cents / 100).toFixed(2)}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 border-t border-[var(--color-line)] pt-3 text-sm text-[var(--color-ink-muted)]">
                  Shipping £{(order.shipping_cents / 100).toFixed(2)} — charged per maker.
                </p>
              </article>
          ))}
        </div>
      )}
    </section>
  );
}
