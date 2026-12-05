import Link from 'next/link';
import { cookies } from 'next/headers';
import { QuantityControl } from '@/components/CartControls';
import { ListingArt } from '@/components/ListingArt';
import { MakerCard } from '@/components/MakerCard';
import { getCart } from '@/lib/commerce';
import { currentBuyer } from '@/lib/session';

export const metadata = { title: 'Basket', robots: { index: false, follow: false } };

const GUEST_CART_COOKIE = 'mk_cart';

export default async function CartPage() {
  const cookieStore = await cookies();
  const guestKey = cookieStore.get(GUEST_CART_COOKIE)?.value ?? null;
  const buyer = await currentBuyer();

  const cart = await getCart({
    sessionKey: guestKey,
    userId: buyer?.id ?? null,
  });

  if (cart.groups.length === 0) {
    return (
      <section className="mk-container pt-16">
        <p className="mk-eyebrow">Your basket</p>
        <h1 className="mk-display mt-4">Nothing in the basket yet.</h1>
        <p className="mt-4 max-w-lg text-[var(--color-ink-muted)]">
          When it has something, it is grouped by maker — because every maker ships independently.
        </p>
        <Link href="/discover" className="mk-button mk-button-platform mt-8">
          Browse the listings
        </Link>
      </section>
    );
  }

  return (
    <section className="mk-container pt-12">
      <p className="mk-eyebrow">Your basket</p>
      <h1 className="mk-display mt-4">
        {cart.groups.length} {cart.groups.length === 1 ? 'maker' : 'makers'}
      </h1>

      <div className="mt-10 grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7 grid gap-8">
          {cart.groups.map((group) => (
            <div key={group.seller_id} className="mk-panel p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-[var(--color-line)] pb-3">
                <MakerCard
                  shopName={group.shop_name}
                  makerSlug={group.maker_slug}
                  accent={group.accent}
                />
                <span className="mk-ref text-[var(--color-ink-muted)]">
                  £{(group.shipping_cents / 100).toFixed(2)} shipping
                </span>
              </div>

              <ul className="mt-4 grid gap-5">
                {group.lines.map((line) => (
                  <li key={line.listing_id} className="flex gap-4">
                    <ListingArt
                      seed={line.seed}
                      alt={`Generated abstract artwork for ${line.title}`}
                      className="w-24 shrink-0 rounded-md"
                      ratio={1}
                    />
                    <div className="min-w-0 flex-1">
                      <Link href={`/listings/${line.slug}`} className="font-medium text-[var(--color-ink)]">
                        {line.title}
                      </Link>
                      <p className="mk-ref mt-1 text-[var(--color-ink-muted)]">
                        £{(line.price_cents / 100).toFixed(2)} each
                      </p>
                      <div className="mt-2">
                        <QuantityControl listingId={line.listing_id} quantity={line.quantity} />
                      </div>
                      {line.available < line.quantity ? (
                        <p className="mk-error">Only {line.available} left.</p>
                      ) : null}
                    </div>
                    <span className="mk-price shrink-0">
                      £{((line.price_cents * line.quantity) / 100).toFixed(2)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <aside className="lg:col-span-5">
          <div className="mk-panel p-5">
            <p className="mk-eyebrow">Summary</p>
            <dl className="mt-4 grid gap-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-[var(--color-ink-muted)]">Items</dt>
                <dd className="mk-ref">£{(cart.subtotal_cents / 100).toFixed(2)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--color-ink-muted)]">
                  Shipping ({cart.groups.length} {cart.groups.length === 1 ? 'maker' : 'makers'})
                </dt>
                <dd className="mk-ref">£{(cart.shipping_cents / 100).toFixed(2)}</dd>
              </div>
              <div className="flex justify-between border-t border-[var(--color-line)] pt-3 text-base">
                <dt className="text-[var(--color-ink)]">Total</dt>
                <dd className="mk-price">£{(cart.total_cents / 100).toFixed(2)}</dd>
              </div>
            </dl>
            <Link href="/checkout" className="mk-button mk-button-platform mt-6 w-full">
              Continue to checkout
            </Link>
            <p className="mt-3 text-xs text-[var(--color-ink-muted)]">
              Totals are computed on the server. The figure your browser sends is ignored.
            </p>
          </div>
        </aside>
      </div>
    </section>
  );
}
