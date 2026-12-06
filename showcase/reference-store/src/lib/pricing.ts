/**
 * Pricing.
 *
 * This is the only place where money is decided. The browser sends line items
 * and a coupon code; every total in this file is computed on the server from
 * integer minor units. Nothing here trusts a number that came from a client.
 */

export type TaxMode = 'exclusive' | 'inclusive' | 'none';

/** One priced line: what was bought, at which unit price, and how many. */
export type PricedLine = {
  variantId: string;
  sku: string;
  unitPriceMinor: number;
  quantity: number;
};

export type Coupon = {
  code: string;
  kind: 'percent' | 'fixed' | 'free_shipping';
  value: number;
  minSubtotalMinor?: number;
  maxRedemptions?: number;
  redeemedCount?: number;
  active?: boolean;
  expiresAt?: string;
};

export type PricingContext = {
  lines: PricedLine[];
  currency: string;
  coupon?: Coupon | null;
  taxMode: TaxMode;
  taxRateBps: number;
  shippingFlatMinor: number;
  freeShippingThresholdMinor: number;
  shippingZoneId?: string;
  /**
   * The moment the coupon rules are judged against. It defaults to the wall
   * clock, but a caller that already holds a clock passes it in, so that a
   * coupon's expiry is decided by the same instant everywhere.
   */
  now?: Date;
};

export type PricingSummary = {
  currency: string;
  subtotalMinor: number;
  discountMinor: number;
  shippingMinor: number;
  taxMinor: number;
  totalMinor: number;
  couponCode: string | null;
};

/**
 * The pricing rules the brief decided, frozen at build time.
 * Tax mode comes from the brief: `exclusive` adds tax on top, `inclusive`
 * extracts it from the price, `none` charges no tax at all.
 */
export const DEFAULT_PRICING: {
  currency: string;
  taxMode: TaxMode;
  taxRateBps: number;
  freeShippingThresholdMinor: number;
} = {
  currency: 'USD',
  taxMode: 'exclusive',
  taxRateBps: 2000,
  freeShippingThresholdMinor: 15000,
};

/**
 * Flat shipping for the default zone, in minor units.
 * The brief lists a flat rate per shipping zone. This skeleton uses the
 * domestic rate; the service layer replaces it with a zone lookup once the
 * shipping zones live in the database.
 */
export const DEFAULT_SHIPPING_FLAT_MINOR = 900;

/** The subtotal of one line. The quantity must be a positive whole number. */
export function lineSubtotalMinor(line: PricedLine): number {
  if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
    throw new RangeError(`Quantity must be a positive whole number, received ${String(line.quantity)}.`);
  }
  if (!Number.isInteger(line.unitPriceMinor) || line.unitPriceMinor < 0) {
    throw new RangeError(
      `Unit price must be a whole number of minor units, received ${String(line.unitPriceMinor)}.`,
    );
  }
  return line.unitPriceMinor * line.quantity;
}

/** The subtotal of every line. */
export function subtotalMinor(lines: readonly PricedLine[]): number {
  return lines.reduce((sum, line) => sum + lineSubtotalMinor(line), 0);
}

/**
 * A coupon may only be applied when it is active, not expired, not over its
 * redemption cap and the subtotal is above its minimum.
 */
export function isCouponUsable(coupon: Coupon, subtotal: number, now: Date = new Date()): boolean {
  if (coupon.active === false) return false;
  if (coupon.value < 0) return false;
  if (coupon.expiresAt !== undefined) {
    const expiry = Date.parse(coupon.expiresAt);
    if (Number.isNaN(expiry) || expiry <= now.getTime()) return false;
  }
  if (coupon.maxRedemptions !== undefined) {
    const redeemed = coupon.redeemedCount ?? 0;
    if (redeemed >= coupon.maxRedemptions) return false;
  }
  if (coupon.minSubtotalMinor !== undefined && subtotal < coupon.minSubtotalMinor) return false;
  return true;
}

/**
 * The discount a coupon is worth, in minor units.
 * A percentage rounds down so the store never loses a fraction of a cent.
 * A fixed discount never exceeds the subtotal. A coupon that does not apply
 * is worth nothing.
 */
export function discountMinor(subtotal: number, coupon?: Coupon | null, now: Date = new Date()): number {
  if (!coupon) return 0;
  if (!isCouponUsable(coupon, subtotal, now)) return 0;
  if (coupon.kind === 'percent') {
    if (coupon.value <= 0) return 0;
    return Math.floor((subtotal * coupon.value) / 100);
  }
  if (coupon.kind === 'fixed') {
    if (coupon.value <= 0) return 0;
    return Math.min(coupon.value, subtotal);
  }
  return 0;
}

/**
 * Shipping for a subtotal.
 * It is free at or above the free-shipping threshold, and free when a valid
 * free-shipping coupon applies. A threshold of zero means the offer is off.
 */
export function shippingMinor(
  subtotal: number,
  context: Pick<PricingContext, 'shippingFlatMinor' | 'freeShippingThresholdMinor' | 'coupon' | 'now'>,
): number {
  const threshold = context.freeShippingThresholdMinor;
  if (threshold > 0 && subtotal >= threshold) return 0;
  const now = context.now ?? new Date();
  if (context.coupon && context.coupon.kind === 'free_shipping' && isCouponUsable(context.coupon, subtotal, now)) {
    return 0;
  }
  return Math.max(0, context.shippingFlatMinor);
}

/**
 * Tax on a taxable amount.
 * `exclusive` adds the tax on top of the amount. `inclusive` extracts the
 * tax that is already contained in the amount. `none` charges nothing.
 */
export function taxMinor(taxableMinor: number, taxMode: TaxMode, taxRateBps: number): number {
  if (taxMode === 'none' || taxRateBps <= 0) return 0;
  if (taxMode === 'exclusive') {
    return Math.round((taxableMinor * taxRateBps) / 10000);
  }
  return Math.round((taxableMinor * taxRateBps) / (10000 + taxRateBps));
}

/**
 * The whole bill, assembled from the parts.
 * The total is never negative, whatever the inputs say.
 */
export function totalMinor(context: PricingContext): number {
  return computePricing(context).totalMinor;
}

/**
 * Price a cart. This is the function the cart page, the checkout page and
 * the order service all call, so they cannot disagree about a total.
 */
export function computePricing(context: PricingContext): PricingSummary {
  const now = context.now ?? new Date();
  const subtotal = subtotalMinor(context.lines);
  const discount = discountMinor(subtotal, context.coupon ?? null, now);
  const discounted = Math.max(0, subtotal - discount);
  const shipping = shippingMinor(discounted, context);
  const tax = taxMinor(discounted, context.taxMode, context.taxRateBps);
  const taxable = context.taxMode === 'inclusive' ? Math.max(0, discounted - tax) : discounted;
  const total = Math.max(0, taxable + tax + shipping);
  const couponApplied = context.coupon ? isCouponUsable(context.coupon, subtotal, now) : false;

  return {
    currency: context.currency,
    subtotalMinor: subtotal,
    discountMinor: discount,
    shippingMinor: shipping,
    taxMinor: tax,
    totalMinor: total,
    couponCode: couponApplied && context.coupon ? context.coupon.code : null,
  };
}
