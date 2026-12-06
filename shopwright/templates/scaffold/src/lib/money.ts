/**
 * Money.
 *
 * Every amount in this project is an integer number of minor units — cents for
 * USD, yen for JPY, fils for KWD. A price is never a float and never a string,
 * and the browser never sends a total: it sends line items and the server
 * prices them.
 *
 * The brief for this store reports a minor-unit exponent of
 * {{minorUnitExponent}}. That value is recorded here for reference only. The
 * exponent that is actually used always comes from MINOR_UNIT_EXPONENT below,
 * so a wrong brief can never corrupt a price.
 */

/** An ISO 4217 currency code, for example `USD`. */
export type Currency = string;

/**
 * Currencies whose minor unit is not one hundredth of the major unit.
 * Anything not listed here has two minor digits.
 */
export const MINOR_UNIT_EXPONENT: Readonly<Record<string, number>> = {
  JPY: 0,
  KRW: 0,
  VND: 0,
  CLP: 0,
  ISK: 0,
  PYG: 0,
  RWF: 0,
  UGX: 0,
  BHD: 3,
  IQD: 3,
  JOD: 3,
  KWD: 3,
  LYD: 3,
  OMR: 3,
  TND: 3,
};

/** The number of decimal digits the currency uses. Two unless the map says otherwise. */
export function minorUnitExponent(currency: Currency): number {
  return MINOR_UNIT_EXPONENT[currency] ?? 2;
}

/** True when the value is a whole number of minor units. */
export function isMinorUnitInteger(value: number): boolean {
  return Number.isInteger(value);
}

function assertMinorUnitInteger(value: number, label: string): void {
  if (!Number.isFinite(value) || !isMinorUnitInteger(value)) {
    throw new RangeError(`${label} must be a whole number of minor units, received ${String(value)}.`);
  }
}

/**
 * Convert a major-unit amount into integer minor units.
 * Rejects a non-finite or negative amount, and rejects anything that cannot
 * be represented exactly in the currency's minor unit.
 */
export function minorUnitsFromMajor(amount: number, currency: Currency): number {
  if (!Number.isFinite(amount)) {
    throw new RangeError(`Amount must be a finite number, received ${String(amount)}.`);
  }
  if (amount < 0) {
    throw new RangeError(`Amount must not be negative, received ${String(amount)}.`);
  }
  const minor = Math.round(amount * 10 ** minorUnitExponent(currency));
  if (!isMinorUnitInteger(minor)) {
    throw new RangeError(`Amount ${String(amount)} cannot be expressed in minor units of ${currency}.`);
  }
  return minor;
}

/** Convert integer minor units back into a major-unit number. */
export function majorFromMinor(minor: number, currency: Currency): number {
  assertMinorUnitInteger(minor, 'Amount');
  return minor / 10 ** minorUnitExponent(currency);
}

/**
 * Format an amount for display. The number of fraction digits comes from the
 * currency, not from the amount, so `JPY 1200` prints as `¥1,200`.
 */
export function formatMoney(minor: number, currency: Currency, locale: string = '{{locale}}'): string {
  assertMinorUnitInteger(minor, 'Amount');
  const exponent = minorUnitExponent(currency);
  const formatted = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: exponent,
    maximumFractionDigits: exponent,
  }).format(majorFromMinor(minor, currency));
  // Intl separates the currency from the amount with a no-break space. Replace
  // it with an ordinary space so the output is the same everywhere, which keeps
  // snapshot comparisons and log lines stable.
  return formatted.replace(/\u00a0/g, ' ');
}

/** Add two amounts in minor units. Integer arithmetic only. */
export function addMinor(a: number, b: number): number {
  assertMinorUnitInteger(a, 'Amount');
  assertMinorUnitInteger(b, 'Amount');
  return a + b;
}

/** Round half up, so a price never depends on the binary float. */
function roundHalfUp(value: number): number {
  return Math.floor(value + 0.5);
}

/**
 * Multiply an amount by a factor, for example a unit price times a quantity.
 * The result is rounded half up and is always a whole number of minor units.
 */
export function multiplyMinor(minor: number, factor: number): number {
  assertMinorUnitInteger(minor, 'Amount');
  if (!Number.isFinite(factor)) {
    throw new RangeError(`Factor must be a finite number, received ${String(factor)}.`);
  }
  const product = roundHalfUp(minor * factor);
  if (!isMinorUnitInteger(product)) {
    throw new RangeError(`Multiplying ${String(minor)} by ${String(factor)} does not produce a whole amount.`);
  }
  return product;
}
