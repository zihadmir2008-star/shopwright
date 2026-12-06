import Link from 'next/link';
import { cookies } from 'next/headers';

import { CheckoutForm } from '@/components/checkout-form';
import { EmptyState } from '@/components/empty-state';
import { Price } from '@/components/price';
import { CART_COOKIE, parseCartCookie } from '@/lib/cart';
import { findVariant } from '@/lib/catalogue';
import {
  computePricing,
  DEFAULT_PRICING,
  DEFAULT_SHIPPING_FLAT_MINOR,
  type PricedLine,
} from '@/lib/pricing';

type CheckoutRow = PricedLine & { label: string };

export default async function CheckoutPage() {
  const store = await cookies();
  const stored = parseCartCookie(store.get(CART_COOKIE)?.value);

  const rows: CheckoutRow[] = [];
  for (const line of stored) {
    const found = findVariant(line.variantId);
    if (!found) continue;
    rows.push({
      variantId: found.variant.id,
      sku: found.variant.sku,
      unitPriceMinor: found.variant.priceMinor,
      quantity: line.quantity,
      label: `${found.product.name} — ${found.variant.label}`,
    });
  }

  // The summary is priced on the server, exactly as the cart priced it.
  const summary = computePricing({
    ...DEFAULT_PRICING,
    lines: rows,
    shippingFlatMinor: DEFAULT_SHIPPING_FLAT_MINOR,
    coupon: null,
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="font-heading text-3xl">Checkout</h1>

      {rows.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="There is nothing to check out"
            description="Your bag is empty. Add a piece and the checkout will open with the order summary already priced."
            action={
              <Link
                href="/shop"
                className="inline-flex min-h-11 items-center justify-center rounded-md bg-brand px-5 text-sm font-semibold text-white"
              >
                Browse the collection
              </Link>
            }
          />
        </div>
      ) : (
        <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_20rem]">
          <section aria-labelledby="details-heading">
            <h2 id="details-heading" className="font-heading text-xl">
              Delivery details
            </h2>
            <p className="mt-1 text-sm text-black/70">
              We use these details for the order confirmation and the delivery note only.
            </p>
            <div className="mt-6">
              <CheckoutForm />
            </div>
          </section>

          <section aria-labelledby="order-summary-heading" className="h-fit rounded-lg border border-black/10 bg-white p-6">
            <h2 id="order-summary-heading" className="font-heading text-xl">
              Order summary
            </h2>
            <ul className="mt-4 space-y-2 text-sm">
              {rows.map((row) => (
                <li key={row.variantId} className="flex justify-between gap-4">
                  <span>
                    {row.label} &times; {row.quantity}
                  </span>
                  <span>
                    <Price minor={row.unitPriceMinor * row.quantity} currency={summary.currency} />
                  </span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-2 border-t border-black/10 pt-4 text-sm">
              <div className="flex justify-between">
                <dt>Subtotal</dt>
                <dd>
                  <Price minor={summary.subtotalMinor} currency={summary.currency} />
                </dd>
              </div>
              <div className="flex justify-between">
                <dt>Shipping</dt>
                <dd>
                  <Price minor={summary.shippingMinor} currency={summary.currency} />
                </dd>
              </div>
              <div className="flex justify-between">
                <dt>Tax</dt>
                <dd>
                  <Price minor={summary.taxMinor} currency={summary.currency} />
                </dd>
              </div>
              <div className="flex justify-between border-t border-black/10 pt-2 text-base font-semibold">
                <dt>Total</dt>
                <dd>
                  <Price minor={summary.totalMinor} currency={summary.currency} />
                </dd>
              </div>
            </dl>
            <p className="mt-4 text-xs text-black/70">
              Payment is handled by {{primaryPaymentProvider}}. The provider collects the card details
              on its own page; this store never sees them. Enabled methods: {{paymentProviders}}.
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
