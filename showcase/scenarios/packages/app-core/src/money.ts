/**
 * Money is stored and computed in integer minor units. Never in floats.
 */

export function toCents(amount: number): number {
  return Math.round(amount * 100);
}

export function formatCents(cents: number, currency = 'USD', locale = 'en-US'): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
  }).format(cents / 100);
}
