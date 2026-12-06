import { describe, it, expect } from 'vitest';

import {
  computePricing,
  discountMinor,
  lineSubtotalMinor,
  shippingMinor,
  subtotalMinor,
  taxMinor,
  totalMinor,
  type Coupon,
  type PricedLine,
  type PricingContext,
} from '../src/lib/pricing';

const LINES: PricedLine[] = [{ variantId: 'CW-1', sku: 'CW-1', unitPriceMinor: 28900, quantity: 2 }];

function context(overrides: Partial<PricingContext> = {}): PricingContext {
  return {
    lines: LINES,
    currency: 'USD',
    coupon: null,
    taxMode: 'exclusive',
    taxRateBps: 2000,
    shippingFlatMinor: 900,
    // No threshold by default, so the flat shipping rate is charged. The
    // threshold has its own case below, because a subtotal above it makes the
    // shipping free and silently changes every total.
    freeShippingThresholdMinor: 0,
    ...overrides,
  };
}

describe('the subtotal', () => {
  it('adds the lines together', () => {
    expect(subtotalMinor(LINES)).toBe(57800);
  });

  it('multiplies the unit price by the quantity', () => {
    expect(lineSubtotalMinor(LINES[0])).toBe(57800);
  });

  it('rejects a quantity of zero', () => {
    expect(() => lineSubtotalMinor({ ...LINES[0], quantity: 0 })).toThrow(RangeError);
  });

  it('rejects a fractional quantity', () => {
    expect(() => lineSubtotalMinor({ ...LINES[0], quantity: 1.5 })).toThrow(RangeError);
  });
});

describe('the discount', () => {
  it('rounds a percentage down', () => {
    const coupon: Coupon = { code: 'TEN', kind: 'percent', value: 10 };
    expect(discountMinor(1005, coupon)).toBe(100);
  });

  it('never takes more than the subtotal', () => {
    const coupon: Coupon = { code: 'BIG', kind: 'fixed', value: 999_999 };
    expect(discountMinor(1000, coupon)).toBe(1000);
  });

  it('is nothing when the coupon is inactive', () => {
    const coupon: Coupon = { code: 'OLD', kind: 'percent', value: 25, active: false };
    expect(discountMinor(1000, coupon)).toBe(0);
  });

  it('is nothing when the cart is under the minimum', () => {
    const coupon: Coupon = { code: 'BIGSPEND', kind: 'percent', value: 25, minSubtotalMinor: 5000 };
    expect(discountMinor(1000, coupon)).toBe(0);
  });

  it('is nothing when the redemption cap has been reached', () => {
    const coupon: Coupon = {
      code: 'LIMITED',
      kind: 'percent',
      value: 25,
      maxRedemptions: 5,
      redeemedCount: 5,
    };
    expect(discountMinor(1000, coupon)).toBe(0);
  });

  it('is nothing when the coupon has expired', () => {
    const coupon: Coupon = {
      code: 'LASTYEAR',
      kind: 'percent',
      value: 25,
      expiresAt: '2020-01-01T00:00:00.000Z',
    };
    expect(discountMinor(1000, coupon)).toBe(0);
  });

  it('applies a coupon that is still valid', () => {
    const coupon: Coupon = { code: 'TEN', kind: 'percent', value: 10 };
    expect(discountMinor(1000, coupon)).toBe(100);
  });
});

describe('shipping', () => {
  it('is free at the threshold', () => {
    expect(
      shippingMinor(15000, { shippingFlatMinor: 900, freeShippingThresholdMinor: 15000, coupon: null }),
    ).toBe(0);
  });

  it('is free above the threshold', () => {
    expect(
      shippingMinor(15001, { shippingFlatMinor: 900, freeShippingThresholdMinor: 15000, coupon: null }),
    ).toBe(0);
  });

  it('is charged below the threshold', () => {
    expect(
      shippingMinor(14999, { shippingFlatMinor: 900, freeShippingThresholdMinor: 15000, coupon: null }),
    ).toBe(900);
  });

  it('is charged when there is no threshold at all', () => {
    expect(
      shippingMinor(1000, { shippingFlatMinor: 900, freeShippingThresholdMinor: 0, coupon: null }),
    ).toBe(900);
  });
});

describe('tax', () => {
  it('is added on top when the tax mode is exclusive', () => {
    expect(taxMinor(10000, 'exclusive', 2000)).toBe(2000);
  });

  it('is taken out of the amount when the tax mode is inclusive', () => {
    expect(taxMinor(12000, 'inclusive', 2000)).toBe(2000);
  });

  it('is nothing when the tax mode is none', () => {
    expect(taxMinor(10000, 'none', 2000)).toBe(0);
  });
});

describe('the total', () => {
  it('adds the shipping and the tax to the subtotal', () => {
    expect(totalMinor(context())).toBe(57800 + 900 + 11560);
  });

  it('takes the discount off before the tax', () => {
    const coupon: Coupon = { code: 'TEN', kind: 'percent', value: 10 };
    const summary = computePricing(context({ coupon }));
    expect(summary.discountMinor).toBe(5780);
    expect(summary.totalMinor).toBe(57800 - 5780 + 900 + 10404);
  });

  it('is never negative', () => {
    const coupon: Coupon = { code: 'EVERYTHING', kind: 'fixed', value: 999_999 };
    const summary = computePricing(context({ coupon }));
    expect(summary.totalMinor).toBeGreaterThanOrEqual(0);
  });

  it('drops the shipping when the subtotal reaches the free-shipping threshold', () => {
    const summary = computePricing(context({ freeShippingThresholdMinor: 15000 }));
    expect(summary.shippingMinor).toBe(0);
    expect(summary.totalMinor).toBe(57800 + 11560);
  });

  it('charges the shipping below the free-shipping threshold', () => {
    const summary = computePricing(context({ freeShippingThresholdMinor: 60000 }));
    expect(summary.shippingMinor).toBe(900);
    expect(summary.totalMinor).toBe(57800 + 900 + 11560);
  });

  it('reports the coupon that was applied', () => {
    const coupon: Coupon = { code: 'TEN', kind: 'percent', value: 10 };
    expect(computePricing(context({ coupon })).couponCode).toBe('TEN');
    expect(computePricing(context()).couponCode).toBeNull();
  });
});
