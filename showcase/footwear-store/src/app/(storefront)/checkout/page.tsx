import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { getCart } from '@/lib/cart';
import { CheckoutForm } from '@/components/checkout-form';

export const metadata: Metadata = {
  title: 'Checkout',
  description: 'Confirm your address and place your order.',
};

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getSession();
  const cart = await getCart(session);
  const params = await searchParams;
  const coupon = typeof params.coupon === 'string' ? params.coupon : null;

  if (cart.lines.length === 0) {
    redirect('/cart');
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
          <li>
            <Link href="/cart" className="text-ink-muted hover:text-accent">
              Bag
            </Link>
          </li>
          <li aria-hidden="true" className="text-ink-muted">
            /
          </li>
          <li className="text-ink">Checkout</li>
        </ol>
      </nav>

      <header className="mb-8">
        <h1>Checkout</h1>
      </header>

      <CheckoutForm
        totals={cart.totals}
        couponCode={coupon ?? cart.coupon?.code ?? null}
        itemCount={cart.itemCount}
      />
    </div>
  );
}
