import { formatMoney } from '@/lib/money';

export type PriceProps = {
  /** The amount in minor units. */
  minor: number;
  /** The ISO 4217 currency code. */
  currency: string;
  className?: string;
};

/**
 * A money value.
 *
 * The number is formatted with the currency's own rules, so the fraction
 * digits are right for dollars, yen and dinars alike.
 */
export function Price({ minor, currency, className }: PriceProps) {
  return <span className={className}>{formatMoney(minor, currency, '{{locale}}')}</span>;
}
