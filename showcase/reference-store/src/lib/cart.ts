import { randomUUID } from 'node:crypto';

/**
 * Cart state.
 *
 * Every function here is pure: it takes lines and returns new lines. That is
 * what makes the cart testable without a browser, a database or a request.
 *
 * The cart holds a variant identifier and a quantity, nothing else. It is
 * re-priced on the server every time it is read, and the browser never sends
 * a total — a total sent by the browser is a price the shopper chose.
 */

export type CartLine = {
  variantId: string;
  quantity: number;
};

/** A line that already carries its server-side price. */
export type CartPricedLine = {
  unitPriceMinor: number;
  quantity: number;
};

/** The cookie the cart is stored in. It is httpOnly: only the server writes it. */
export const CART_COOKIE = 'sw_cart';

/**
 * The cookie that carries the summary of the order that was just placed, so
 * the confirmation page can show it. It is httpOnly and short-lived.
 */
export const ORDER_SUMMARY_COOKIE = 'sw_last_order';

/**
 * The most a single line may hold.
 *
 * The cart form says the same thing, but the form is not the boundary: the
 * cart lives in a cookie, and a cookie can be written by anyone who can send
 * a request. A line that carries more than this is refused rather than
 * priced, because a quantity that large is not something a shopper chose.
 */
export const MAX_LINE_QUANTITY = 10;

function assertQuantity(quantity: number): void {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new RangeError(`Quantity must be a positive whole number, received ${String(quantity)}.`);
  }
}

/** A quantity the server is willing to price. */
function assertLineQuantity(quantity: number): void {
  assertQuantity(quantity);
  if (quantity > MAX_LINE_QUANTITY) {
    throw new RangeError(
      `A single line may hold at most ${MAX_LINE_QUANTITY} items, received ${String(quantity)}.`,
    );
  }
}

/** Add a line, or raise the quantity of the line that is already there. */
export function addLine(lines: readonly CartLine[], line: CartLine): CartLine[] {
  assertLineQuantity(line.quantity);
  const existing = lines.find((candidate) => candidate.variantId === line.variantId);
  if (!existing) {
    return [...lines, { variantId: line.variantId, quantity: line.quantity }];
  }
  const total = existing.quantity + line.quantity;
  if (total > MAX_LINE_QUANTITY) {
    throw new RangeError(
      `A single line may hold at most ${MAX_LINE_QUANTITY} items, received ${String(total)}.`,
    );
  }
  return lines.map((candidate) =>
    candidate.variantId === line.variantId
      ? { variantId: candidate.variantId, quantity: total }
      : candidate,
  );
}

/** Drop a line completely. */
export function removeLine(lines: readonly CartLine[], variantId: string): CartLine[] {
  return lines.filter((line) => line.variantId !== variantId);
}

/**
 * Set the quantity of a line.
 * The quantity must be a positive whole number; anything else is a bug in the
 * caller, not a value to silently correct.
 */
export function setQuantity(lines: readonly CartLine[], variantId: string, quantity: number): CartLine[] {
  assertLineQuantity(quantity);
  const exists = lines.some((line) => line.variantId === variantId);
  if (!exists) {
    return [...lines, { variantId, quantity }];
  }
  return lines.map((line) => (line.variantId === variantId ? { variantId, quantity } : line));
}

/** Fold duplicate lines into one, summing their quantities. */
export function mergeLines(lines: readonly CartLine[]): CartLine[] {
  const merged = new Map<string, number>();
  const refused = new Set<string>();
  for (const line of lines) {
    if (refused.has(line.variantId)) continue;
    if (!Number.isInteger(line.quantity) || line.quantity <= 0) continue;
    const total = (merged.get(line.variantId) ?? 0) + line.quantity;
    if (total > MAX_LINE_QUANTITY) {
      // The only way to get here is a cart the server did not write, because
      // every other path refuses the quantity first. Such a line is dropped
      // rather than priced.
      refused.add(line.variantId);
      merged.delete(line.variantId);
      continue;
    }
    merged.set(line.variantId, total);
  }
  return [...merged.entries()].map(([variantId, quantity]) => ({ variantId, quantity }));
}

/** The subtotal of lines that already carry a server-side price. */
export function cartSubtotalMinor(lines: readonly CartPricedLine[]): number {
  return lines.reduce((sum, line) => {
    if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
      throw new RangeError(`Quantity must be a positive whole number, received ${String(line.quantity)}.`);
    }
    return sum + line.unitPriceMinor * line.quantity;
  }, 0);
}

/**
 * A fresh idempotency key.
 * The scope keeps keys from different operations apart; the random part makes
 * a retry of the same operation impossible to confuse with the first attempt.
 */
export function buildIdempotencyKey(scope: string): string {
  return `${scope}:${randomUUID()}`;
}

function isCartLine(entry: unknown): entry is CartLine {
  if (typeof entry !== 'object' || entry === null) return false;
  const candidate = entry as { variantId?: unknown; quantity?: unknown };
  return (
    typeof candidate.variantId === 'string' &&
    candidate.variantId.length > 0 &&
    typeof candidate.quantity === 'number' &&
    Number.isInteger(candidate.quantity) &&
    candidate.quantity > 0 &&
    candidate.quantity <= MAX_LINE_QUANTITY
  );
}

/** Encode cart lines for the cart cookie. */
export function serializeCartCookie(lines: readonly CartLine[]): string {
  return encodeURIComponent(JSON.stringify(mergeLines(lines)));
}

/** Decode cart lines from the cart cookie. A damaged cookie reads as an empty cart. */
export function parseCartCookie(value: string | undefined): CartLine[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(decodeURIComponent(value));
    if (!Array.isArray(parsed)) return [];
    const lines: CartLine[] = [];
    for (const entry of parsed) {
      if (isCartLine(entry)) lines.push(entry);
    }
    return mergeLines(lines);
  } catch {
    return [];
  }
}

/**
 * Read the cart from the request cookie.
 * This is a server-side read: the caller re-prices the lines it returns.
 */
export async function readCartLines(): Promise<CartLine[]> {
  const { cookies } = await import('next/headers');
  const store = await cookies();
  return parseCartCookie(store.get(CART_COOKIE)?.value);
}
