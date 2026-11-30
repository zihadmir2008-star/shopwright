import type { Metadata } from 'next';
import Link from 'next/link';
import { getSession } from '@/lib/auth';
import { getCart } from '@/lib/cart';
import { formatMoney } from '@/lib/money';
import { CartLines } from '@/components/cart-lines';

export const metadata: Metadata = {
  title: 'Your bag',
  description: 'Review the pairs in your bag before checking out.',
};

export default async function CartPage() {
  const session = await getSession();
  const cart = await getCart(session);

  if (cart.lines.length === 0) {
    return (
      <div className="container-page py-20 text-center">
        <h1>Your bag is empty</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-body">
          Nothing in here yet. Have a look through the range — the Ridge and Vale lasts are the
          ones we wear most.
        </p>
        <Link href="/shop" className="btn btn-primary btn-lg mt-8">
          Shop the range
        </Link>
      </div>
    );
  }

  return (
    <div className="container-page py-10 md:py-14">
      <nav aria-label="Breadcrumb" className="mb-6 text-sm font-bold text-ink">
        <ol className="flex items-center gap-2">
          <li>
            <Link href="/" className="text-ink-muted hover:text-accent">
              Home
            </Link>
          </li>
          <li aria-hidden="true" className="text-ink-muted">
            /
          </li>
          <li className="text-ink">Bag</li>
        </ol>
      </nav>

      <header className="mb-8">
        <h1>Your bag</h1>
        <p className="mt-2 text-sm text-ink-muted">
          {cart.itemCount} {cart.itemCount === 1 ? 'pair' : 'pairs'}
        </p>
      </header>

      <div className="grid gap-10 lg:grid-cols-[1fr_360px]">
        <div>
          <CartLines lines={cart.lines} />
        </div>

        <aside className="lg:sticky lg:top-32 lg:self-start">
          <div className="rounded-2xl border border-line bg-surface-raised p-6">
            <h2 className="font-display text-lg font-bold text-ink">Summary</h2>

            <dl className="mt-5 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink-body">Subtotal</dt>
                <dd className="font-semibold text-ink">{formatMoney(cart.totals.subtotal)}</dd>
              </div>
              {cart.totals.discount > 0 && (
                <div className="flex justify-between text-success">
                  <dt>
                    Discount
                    {cart.coupon ? ` (${cart.coupon.code})` : ''}
                  </dt>
                  <dd className="font-semibold">−{formatMoney(cart.totals.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-ink-body">Shipping</dt>
                <dd className="font-semibold text-ink">
                  {cart.totals.shipping === 0 ? 'Free' : formatMoney(cart.totals.shipping)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-body">Tax (8%)</dt>
                <dd className="font-semibold text-ink">{formatMoney(cart.totals.tax)}</dd>
              </div>
              <div className="flex justify-between border-t border-line pt-3 text-base">
                <dt className="font-bold text-ink">Total</dt>
                <dd className="font-bold text-ink">{formatMoney(cart.totals.grandTotal)}</dd>
              </div>
            </dl>

            <Link href="/checkout" className="btn btn-primary btn-lg mt-6 w-full">
              Checkout
            </Link>

            <p className="mt-4 text-center text-xs text-ink-muted">
              Taxes and shipping are calculated on the server. Prices cannot be edited here.
            </p>

            {cart.totals.shipping > 0 && (
              <p className="mt-4 rounded-xl bg-accent-soft p-3 text-xs text-ink-body">
                Add {formatMoney(15000 - cart.totals.subtotal)} more for free standard shipping.
              </p>
            )}
          </div>

          <div className="mt-4 rounded-2xl border border-line p-5">
            <h3 className="text-sm font-bold text-ink">Have a code?</h3>
            <form action="/api/coupon" method="post" className="mt-3 flex gap-2">
              <label htmlFor="couponCode" className="sr-only">
                Discount code
              </label>
              <input
                id="couponCode"
                name="code"
                placeholder="WELCOME10"
                className="field-input flex-1"
              />
              <button type="submit" className="btn btn-secondary">
                Apply
              </button>
            </form>
            <p className="mt-2 text-xs text-ink-muted">
              Try <span className="font-semibold">WELCOME10</span>,{' '}
              <span className="font-semibold">FREESHIP</span> or{' '}
              <span className="font-semibold">CAIRN25</span>.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
