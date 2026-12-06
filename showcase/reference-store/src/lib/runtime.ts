/**
 * The two things a server-side module needs from its environment.
 *
 * A clock and an id generator are injected rather than read from the global
 * `Date` and `crypto.randomUUID`, so that every decision a service makes —
 * "has this coupon expired?", "is this webhook stale?" — can be driven
 * deterministically from a test. Nothing in `src/lib` may call `new Date()`
 * or `randomUUID()` directly for a value that a business rule depends on.
 */

/** Returns the current moment. */
export type Clock = () => Date;

/** Returns a new identifier. */
export type IdGenerator = () => string;

/** The wall clock. Used by production code, never by a test that asserts on time. */
export function systemClock(): Clock {
  return () => new Date();
}

/**
 * A predictable id generator: `order_0001`, `order_0002` and so on.
 * The prefix keeps ids from different kinds of record apart in a log line.
 */
export function sequenceIds(prefix: string, start: number = 1): IdGenerator {
  let next = start;
  return () => {
    const id = `${prefix}_${String(next).padStart(4, '0')}`;
    next += 1;
    return id;
  };
}
