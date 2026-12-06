import Link from 'next/link';
import { cookies } from 'next/headers';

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

type CartRow = PricedLine & { label: string };

export default async function CartPage() {
  const store = await cookies();
  const stored = parseCartCookie(store.get(CART_COOKIE)?.value);

  const rows: CartRow[] = [];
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

  // Every total below is computed on the server. The browser only ever sent
  // a variant and a quantity.
  const summary = computePricing({
    ...DEFAULT_PRICING,
    lines: rows,
    shippingFlatMinor: DEFAULT_SHIPPING_FLAT_MINOR,
    coupon: null,
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="font-heading text-3xl">Your bag</h1>

      {rows.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="Your bag is empty"
            description="Nothing has been added yet. The collection is small and changes slowly, so it is worth a look."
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
          <section aria-labelledby="bag-heading">
            <h2 id="bag-heading" className="sr-only">
              Items in your bag
            </h2>
            <ul className="divide-y divide-black/10 border-y border-black/10">
              {rows.map((row) => (
                <li key={row.variantId} className="flex flex-wrap items-center justify-between gap-4 py-4">
                  <div>
                    <p className="font-semibold">{row.label}</p>
                    <p className="text-sm text-black/70">
                      {row.sku} &middot; quantity {row.quantity}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <Price minor={row.unitPriceMinor * row.quantity} currency={summary.currency} />
                    <form method="post" action="/api/cart">
                      <input type="hidden" name="intent" value="remove" />
                      <input type="hidden" name="variantId" value={row.variantId} />
                      <button
                        type="submit"
                        className="inline-flex min-h-11 items-center justify-center rounded-md border border-black/20 px-3 text-sm"
                      >
                        Remove
                      </button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-4">
              <Link href="/shop" className="inline-flex min-h-11 items-center underline underline-offset-4">
                Keep shopping
              </Link>
            </p>
          </section>

          <section aria-labelledby="summary-heading" className="h-fit rounded-lg border border-black/10 bg-white p-6">
            <h2 id="summary-heading" className="font-heading text-xl">
              Summary
            </h2>
            <dl className="mt-4 space-y-2 text-sm">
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
            <p className="mt-3 text-xs text-black/70">
              {DEFAULT_PRICING.taxMode === 'inclusive'
                ? 'Tax is already included in the prices above.'
                : DEFAULT_PRICING.taxMode === 'none'
                  ? 'No tax is charged on this order.'
                  : 'Tax is added on top of the prices above.'}
            </p>
            <Link
              href="/checkout"
              className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-md bg-brand px-5 text-sm font-semibold text-white"
            >
              Checkout
            </Link>
          </section>
        </div>
      )}
    </div>
  );
}
