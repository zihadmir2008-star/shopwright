import { computePricing, type Coupon, type PricingContext } from './pricing';
import { InMemoryOrderStore, type Order, type OrderLine } from './orders';
import type { Clock, IdGenerator } from './runtime';

/**
 * Checkout.
 *
 * This is the server side of placing an order, and it exists to make one
 * promise: **the browser never decides what an order costs.**
 *
 * The browser sends what it wants to buy. The server looks the price up, checks
 * the stock, applies the coupon and computes the total. If the browser also
 * sent a total and that total is not the server's total, the request is
 * refused rather than quietly corrected — a client that disagrees with the
 * server about the price is a client that is being tampered with, and the
 * operator needs to see it.
 *
 * Every dependency is injected, so the whole flow runs in a test without a
 * database, a network or a browser.
 */

/** Why a checkout was refused. */
export type CheckoutErrorCode =
  | 'tampered_total'
  | 'invalid_quantity'
  | 'unknown_variant'
  | 'variant_unavailable'
  | 'out_of_stock'
  | 'coupon_already_redeemed'
  | 'coupon_not_usable'
  | 'duplicate_order';

/** A refused checkout. */
export class CheckoutError extends Error {
  readonly code: CheckoutErrorCode;

  constructor(code: CheckoutErrorCode, message: string) {
    super(message);
    this.name = 'CheckoutError';
    this.code = code;
  }
}

/** One thing the customer wants to buy. */
export type CheckoutLineRequest = {
  variantId: string;
  quantity: number;
  /**
   * A unit price the browser sent, if it sent one.
   *
   * The server ignores it. It is here so that a test can send a tampered price
   * and prove that it changes nothing.
   */
  unitPriceMinor?: number;
};

/** What the browser claims the order costs. */
export type CheckoutRequest = {
  lines: CheckoutLineRequest[];
  couponCode?: string | null;
  /** A total the browser computed. Refused when it is not the server's total. */
  clientTotalMinor?: number;
  /** Stable for one checkout attempt. The same key makes one order, not two. */
  idempotencyKey: string;
  customer: { id: string | null; email: string };
  currency: string;
};

/** A product variant, as the catalogue knows it. */
export type VariantRecord = {
  variantId: string;
  sku: string;
  productName: string;
  unitPriceMinor: number;
  stock: number;
  active: boolean;
};

/**
 * The catalogue and the stock ledger.
 *
 * `reserveStock` is a compare-and-set: it either takes the units or it does
 * not, and it never leaves the stock below zero. It is synchronous on purpose —
 * two checkouts that race for the last unit must not both see "one left".
 */
export interface VariantStore {
  find(variantId: string): VariantRecord | undefined;
  /** Take `quantity` units. Returns false when there are not enough. */
  reserveStock(variantId: string, quantity: number): boolean;
  /** Put units back, used when a later step of the same checkout fails. */
  releaseStock(variantId: string, quantity: number): void;
}

/** The in-memory catalogue. */
export class InMemoryVariantStore implements VariantStore {
  private readonly variants = new Map<string, VariantRecord>();

  constructor(seed: readonly VariantRecord[] = []) {
    for (const variant of seed) {
      this.variants.set(variant.variantId, { ...variant });
    }
  }

  find(variantId: string): VariantRecord | undefined {
    const variant = this.variants.get(variantId);
    return variant ? { ...variant } : undefined;
  }

  reserveStock(variantId: string, quantity: number): boolean {
    const variant = this.variants.get(variantId);
    if (!variant) return false;
    if (variant.stock < quantity) return false;
    variant.stock -= quantity;
    return true;
  }

  releaseStock(variantId: string, quantity: number): void {
    const variant = this.variants.get(variantId);
    if (!variant) return;
    variant.stock += quantity;
  }

  /** The stock left, for a test to assert on. */
  stockOf(variantId: string): number {
    return this.variants.get(variantId)?.stock ?? 0;
  }
}

/** A coupon, and whether it has already been spent. */
export type CouponRecord = Coupon & {
  /** The orders that redeemed this coupon. */
  redeemedBy: string[];
};

/**
 * The coupon ledger.
 *
 * A single-use coupon is redeemed exactly once. The redemption is recorded
 * against the order that used it, so a replay is visible rather than silent.
 */
export interface CouponStore {
  find(code: string): CouponRecord | undefined;
  /** Record a redemption. Returns false when the coupon was already spent. */
  redeem(code: string, orderId: string): boolean;
}

export class InMemoryCouponStore implements CouponStore {
  private readonly coupons = new Map<string, CouponRecord>();

  constructor(seed: readonly CouponRecord[] = []) {
    for (const coupon of seed) {
      this.coupons.set(coupon.code.toUpperCase(), { ...coupon, redeemedBy: [...coupon.redeemedBy] });
    }
  }

  find(code: string): CouponRecord | undefined {
    const coupon = this.coupons.get(code.toUpperCase());
    return coupon ? { ...coupon, redeemedBy: [...coupon.redeemedBy] } : undefined;
  }

  redeem(code: string, orderId: string): boolean {
    const key = code.toUpperCase();
    const coupon = this.coupons.get(key);
    if (!coupon) return false;

    const cap = coupon.maxRedemptions ?? Number.POSITIVE_INFINITY;
    const alreadySpent = coupon.redeemedBy.includes(orderId);
    if (alreadySpent || coupon.redeemedBy.length >= cap) return false;

    coupon.redeemedBy.push(orderId);
    coupon.redeemedCount = coupon.redeemedBy.length;
    return true;
  }
}

export type CheckoutDeps = {
  variants: VariantStore;
  coupons: CouponStore;
  orders: InMemoryOrderStore;
  pricing: Omit<PricingContext, 'lines' | 'coupon'>;
  clock: Clock;
  ids: IdGenerator;
};

/**
 * Place an order.
 *
 * The order of the work is the security property:
 *
 * 1. the idempotency key is checked, so a retry never makes a second order;
 * 2. every line's quantity is checked, so a negative quantity cannot become a
 *    credit;
 * 3. every unit price comes from the catalogue, so a tampered price is ignored;
 * 4. the total is computed on the server, and a client total that disagrees
 *    with it refuses the whole request;
 * 5. the stock is reserved with a compare-and-set, so the last unit can only be
 *    sold once;
 * 6. the coupon is redeemed last, and only once.
 */
export async function checkout(
  deps: CheckoutDeps,
  request: CheckoutRequest,
): Promise<{ order: Order; totalMinor: number }> {
  const { variants, coupons, orders, pricing, clock, ids } = deps;

  // 1. One checkout attempt, one order.
  const existing = orders.findByIdempotencyKey(request.idempotencyKey);
  if (existing) {
    throw new CheckoutError(
      'duplicate_order',
      `The checkout key "${request.idempotencyKey}" has already produced an order.`,
    );
  }

  // 2. Quantities. A negative or fractional quantity is refused outright.
  for (const line of request.lines) {
    if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
      throw new CheckoutError(
        'invalid_quantity',
        `Quantity must be a positive whole number, received ${String(line.quantity)}.`,
      );
    }
  }
  if (request.lines.length === 0) {
    throw new CheckoutError('invalid_quantity', 'An order must contain at least one line.');
  }

  // 3. Prices come from the catalogue. The browser's price is never read.
  const pricedLines = request.lines.map((line) => {
    const variant = variants.find(line.variantId);
    if (!variant) {
      throw new CheckoutError('unknown_variant', `Unknown variant "${line.variantId}".`);
    }
    if (!variant.active) {
      throw new CheckoutError(
        'variant_unavailable',
        `The variant "${line.variantId}" is not available for sale.`,
      );
    }
    return {
      variantId: variant.variantId,
      sku: variant.sku,
      productName: variant.productName,
      unitPriceMinor: variant.unitPriceMinor,
      quantity: line.quantity,
    };
  });

  // 4. The coupon. A coupon that has already been spent is refused.
  const now = clock();
  let coupon: Coupon | null = null;
  if (request.couponCode) {
    const record = coupons.find(request.couponCode);
    if (!record) {
      throw new CheckoutError('coupon_not_usable', `Unknown coupon "${request.couponCode}".`);
    }
    if (record.redeemedBy.length >= (record.maxRedemptions ?? Number.POSITIVE_INFINITY)) {
      throw new CheckoutError(
        'coupon_already_redeemed',
        `The coupon "${record.code}" has already been used.`,
      );
    }
    coupon = record;
  }

  const summary = computePricing({
    ...pricing,
    lines: pricedLines.map((line) => ({
      variantId: line.variantId,
      sku: line.sku,
      unitPriceMinor: line.unitPriceMinor,
      quantity: line.quantity,
    })),
    coupon,
    now,
  });

  // 5. A client total that disagrees with the server's total refuses the order.
  if (
    request.clientTotalMinor !== undefined &&
    request.clientTotalMinor !== summary.totalMinor
  ) {
    throw new CheckoutError(
      'tampered_total',
      `The client sent a total of ${request.clientTotalMinor}, but the server computed ${summary.totalMinor}.`,
    );
  }

  const orderId = ids();
  const orderNumber = `SW-${orderId.replace(/\D/g, '').slice(-6) || '000000'}`;

  // 6. Reserve the stock. Every line is taken back if a later line cannot be.
  const reserved: Array<{ variantId: string; quantity: number }> = [];
  try {
    for (const line of pricedLines) {
      if (!variants.reserveStock(line.variantId, line.quantity)) {
        throw new CheckoutError(
          'out_of_stock',
          `There is not enough stock of "${line.variantId}" for this order.`,
        );
      }
      reserved.push({ variantId: line.variantId, quantity: line.quantity });
    }
  } catch (error) {
    for (const line of reserved) variants.releaseStock(line.variantId, line.quantity);
    throw error;
  }

  const lines: OrderLine[] = pricedLines.map((line) => ({
    variantId: line.variantId,
    sku: line.sku,
    productName: line.productName,
    quantity: line.quantity,
    unitPriceMinor: line.unitPriceMinor,
    lineTotalMinor: line.unitPriceMinor * line.quantity,
  }));

  const timestamp = now.toISOString();
  const order: Order = {
    id: orderId,
    orderNumber,
    customerId: request.customer.id,
    email: request.customer.email,
    status: 'pending',
    lines,
    subtotalMinor: summary.subtotalMinor,
    discountMinor: summary.discountMinor,
    shippingMinor: summary.shippingMinor,
    taxMinor: summary.taxMinor,
    totalMinor: summary.totalMinor,
    currency: summary.currency,
    couponCode: summary.couponCode,
    idempotencyKey: request.idempotencyKey,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  orders.insert(order);

  // 7. The coupon is spent last, and only once. A coupon that loses the race
  //    refuses the order and the stock goes back.
  if (request.couponCode) {
    if (!coupons.redeem(request.couponCode, order.id)) {
      for (const line of reserved) variants.releaseStock(line.variantId, line.quantity);
      orders.update({ ...order, status: 'cancelled' });
      throw new CheckoutError(
        'coupon_already_redeemed',
        `The coupon "${request.couponCode}" has already been used.`,
      );
    }
  }

  return { order, totalMinor: summary.totalMinor };
}
