/**
 * Money is stored and computed in integer minor units (cents). Never floats.
 */

export const CURRENCY = 'USD' as const;
export type Currency = typeof CURRENCY;

export function formatMoney(minorUnits: number, currency: string = CURRENCY): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(minorUnits / 100);
}

/** Percentage discount, rounded half-up to the nearest cent. */
export function applyPercentOff(subtotal: number, percent: number): number {
  if (percent <= 0) return 0;
  return Math.round((subtotal * percent) / 100);
}

/** Never returns a negative amount. */
export function clampDiscount(discount: number, subtotal: number): number {
  return Math.max(0, Math.min(discount, subtotal));
}

export function discountPercent(base: number, current: number): number {
  if (base <= 0 || current >= base) return 0;
  return Math.round(((base - current) / base) * 100);
}

/** Flat-rate shipping tiers, in minor units. */
export const SHIPPING_TIERS = [
  { id: 'standard', label: 'Standard', amount: 0, freeOver: 15000 },
  { id: 'express', label: 'Express (2–3 days)', amount: 1200, freeOver: 25000 },
] as const;

export function shippingCost(subtotal: number, tierId: string = 'standard'): number {
  const tier = SHIPPING_TIERS.find((t) => t.id === tierId) ?? SHIPPING_TIERS[0];
  if (subtotal <= 0) return 0;
  if (tier.freeOver > 0 && subtotal >= tier.freeOver) return 0;
  return tier.amount;
}

/** Tax rate applied to the discounted subtotal. */
export const TAX_RATE = 0.08;

export function taxOn(amount: number): number {
  return Math.round(amount * TAX_RATE);
}

export type Totals = {
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  grandTotal: number;
};

/**
 * The single place where a cart becomes money. The browser never sends a total;
 * it sends line items and a coupon code, and this function computes the result.
 */
export function computeTotals(
  lines: { unitPrice: number; quantity: number }[],
  options: {
    discount?: number;
    freeShipping?: boolean;
    shippingTier?: string;
    taxRate?: number;
  } = {},
): Totals {
  const subtotal = lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
  const discount = clampDiscount(options.discount ?? 0, subtotal);
  const taxable = subtotal - discount;
  const shipping = options.freeShipping ? 0 : shippingCost(taxable, options.shippingTier);
  const tax = Math.round(taxable * (options.taxRate ?? TAX_RATE));
  const grandTotal = taxable + shipping + tax;
  return { subtotal, discount, shipping, tax, grandTotal };
}
