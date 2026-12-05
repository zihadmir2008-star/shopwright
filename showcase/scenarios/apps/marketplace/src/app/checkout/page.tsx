import Link from 'next/link';
import { cookies } from 'next/headers';
import { CheckoutButton, SignInForm } from '@/components/CheckoutControls';
import { MakerCard } from '@/components/MakerCard';
import { getCart } from '@/lib/commerce';
import { currentBuyer } from '@/lib/session';

export const metadata = { title: 'Checkout', robots: { index: false, follow: false } };

export default async function CheckoutPage() {
  const cookieStore = await cookies();
  const guestKey = cookieStore.get('mk_cart')?.value ?? null;
  const buyer = await currentBuyer();

  const cart = await getCart({
    sessionKey: guestKey,
    userId: buyer?.id ?? null,
  });

  if (cart.groups.length === 0) {
    return (
      <section className="mk-container pt-16">
        <h1 className="mk-display">There is nothing to check out.</h1>
        <Link href="/discover" className="mk-button mk-button-platform mt-8">
          Browse the listings
        </Link>
      </section>
    );
  }

  if (!buyer) {
    return (
      <section className="mk-container pt-16">
        <p className="mk-eyebrow">Checkout</p>
        <h1 className="mk-display mt-4">Sign in to place the order.</h1>
        <div className="mk-panel mt-8 max-w-sm p-6">
          <SignInForm
            endpoint="/api/auth/buyer-sign-in"
            hint="A seeded buyer is available for the acceptance run: buyer@test.test / DevBuyer!2026"
          />
        </div>
      </section>
    );
  }

  return (
    <section className="mk-container pt-12">
      <p className="mk-eyebrow">Checkout — {buyer.display_name}</p>
      <h1 className="mk-display mt-4">One payment, {cart.groups.length} makers.</h1>

      <div className="mt-10 grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7 grid gap-5">
          {cart.groups.map((group) => (
            <div key={group.seller_id} className="mk-panel p-5">
              <MakerCard
                shopName={group.shop_name}
                makerSlug={group.maker_slug}
                accent={group.accent}
              />
              <ul className="mt-4 grid gap-2">
                {group.lines.map((line) => (
                  <li key={line.listing_id} className="flex justify-between gap-4 text-sm">
                    <span>
                      {line.title}{' '}
                      <span className="mk-ref text-[var(--color-ink-muted)]">× {line.quantity}</span>
                    </span>
                    <span className="mk-ref">
                      £{((line.price_cents * line.quantity) / 100).toFixed(2)}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 border-t border-[var(--color-line)] pt-3 text-sm">
                Shipping from this maker:{' '}
                <span className="mk-ref">£{(group.shipping_cents / 100).toFixed(2)}</span>
              </p>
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
                <dt className="text-[var(--color-ink-muted)]">Shipping</dt>
                <dd className="mk-ref">£{(cart.shipping_cents / 100).toFixed(2)}</dd>
              </div>
              <div className="flex justify-between border-t border-[var(--color-line)] pt-3 text-base">
                <dt className="text-[var(--color-ink)]">Total</dt>
                <dd className="mk-price">£{(cart.total_cents / 100).toFixed(2)}</dd>
              </div>
            </dl>

            <div className="mt-6">
              <CheckoutButton />
            </div>

            <p className="mt-4 text-xs text-[var(--color-ink-muted)]">
              No payment provider is configured in this environment. The order is recorded through a
              labelled test payment adapter and nothing is charged.
            </p>
          </div>
        </aside>
      </div>
    </section>
  );
}
