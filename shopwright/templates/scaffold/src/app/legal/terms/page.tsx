import Link from 'next/link';

export const metadata = {
  title: 'Terms of sale',
  description: 'The terms {{storeName}} sells under.',
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="font-heading text-3xl">Terms of sale</h1>
      <p className="mt-2 text-sm text-black/70">Last updated {{year}}.</p>

      <div className="mt-8 space-y-6 text-black/80">
        <section>
          <h2 className="font-heading text-xl">Orders</h2>
          <p className="mt-2">
            An order is accepted when we send the confirmation email. Until the payment provider
            confirms the payment, the order stays pending.
          </p>
        </section>

        <section>
          <h2 className="font-heading text-xl">Prices</h2>
          <p className="mt-2">
            Prices are shown in {{currency}} and calculated on the server when the order is placed.
            Tax is charged according to the rate that applies to your address at that moment.
          </p>
        </section>

        <section>
          <h2 className="font-heading text-xl">Delivery</h2>
          <p className="mt-2">
            Delivery times are estimates. Where a piece is made to order, we say so on the product
            page and we will not charge you until it is on its way.
          </p>
        </section>

        <section>
          <h2 className="font-heading text-xl">Returns</h2>
          <p className="mt-2">
            You can send a piece back within 30 days of delivery. Pieces that have been made to your
            measurements are not returnable, and that is stated on the product page before you buy.
          </p>
        </section>
      </div>

      <p className="mt-10">
        <Link href="/contact" className="inline-flex min-h-11 items-center underline underline-offset-4">
          Ask us anything before you order
        </Link>
      </p>
    </div>
  );
}
