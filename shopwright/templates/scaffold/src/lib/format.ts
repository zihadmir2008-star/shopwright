/**
 * Formatting helpers.
 *
 * Dates are formatted with the locale the brief chose, so the storefront and
 * the transactional email say the same thing.
 */

const LOCALE = '{{locale}}';

function toDate(value: string | Date): Date {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`Cannot format ${String(value)} as a date.`);
  }
  return date;
}

/** A date, for example 14 March 2026. */
export function formatDate(value: string | Date): string {
  return new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium' }).format(toDate(value));
}

/** A date and a time, for example 14 March 2026 at 15:04. */
export function formatDateTime(value: string | Date): string {
  return new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium', timeStyle: 'short' }).format(toDate(value));
}

/** A URL-safe slug built from a name. */
export function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}
