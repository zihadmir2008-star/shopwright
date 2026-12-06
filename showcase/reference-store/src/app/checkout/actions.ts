'use server';

import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { buildIdempotencyKey, CART_COOKIE, ORDER_SUMMARY_COOKIE, parseCartCookie } from '@/lib/cart';
import { findVariant } from '@/lib/catalogue';
import {
  computePricing,
  DEFAULT_PRICING,
  DEFAULT_SHIPPING_FLAT_MINOR,
  type PricedLine,
} from '@/lib/pricing';
import { checkoutSchema, formatValidationError } from '@/lib/validation';

/** The state the checkout form comes back with after every attempt. */
type CheckoutState = {
  errors: Record<string, string>;
  orderId: string | null;
};

type OrderItem = {
  name: string;
  quantity: number;
  unitPriceMinor: number;
};

/**
 * Place the order.
 *
 * The fields are validated on the server, the cart is priced on the server,
 * and the order number is generated here. No payment provider is called: that
 * is the next step, and it happens after this action creates the order and
 * redirects to the confirmation page.
 */
export async function placeOrder(
  previous: CheckoutState,
  formData: FormData,
): Promise<CheckoutState> {
  const parsed = checkoutSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { errors: formatValidationError(parsed.error), orderId: null };
  }

  const store = await cookies();
  const stored = parseCartCookie(store.get(CART_COOKIE)?.value);

  const lines: PricedLine[] = [];
  const items: OrderItem[] = [];
  for (const line of stored) {
    const found = findVariant(line.variantId);
    if (!found) continue;
    lines.push({
      variantId: found.variant.id,
      sku: found.variant.sku,
      unitPriceMinor: found.variant.priceMinor,
      quantity: line.quantity,
    });
    items.push({
      name: `${found.product.name} — ${found.variant.label}`,
      quantity: line.quantity,
      unitPriceMinor: found.variant.priceMinor,
    });
  }

  if (lines.length === 0) {
    return {
      errors: { cart: 'Your bag is empty. Add a piece before checking out.' },
      orderId: null,
    };
  }

  const summary = computePricing({
    ...DEFAULT_PRICING,
    lines,
    shippingFlatMinor: DEFAULT_SHIPPING_FLAT_MINOR,
    coupon: null,
  });

  const orderId = randomUUID();
  const idempotencyKey = buildIdempotencyKey('order');

  const order = {
    orderId,
    idempotencyKey,
    email: parsed.data.email,
    items,
    subtotalMinor: summary.subtotalMinor,
    shippingMinor: summary.shippingMinor,
    taxMinor: summary.taxMinor,
    totalMinor: summary.totalMinor,
    currency: summary.currency,
  };

  store.set(ORDER_SUMMARY_COOKIE, encodeURIComponent(JSON.stringify(order)), {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60,
  });
  store.delete(CART_COOKIE);

  redirect(`/order/${orderId}/confirmation`);
}
