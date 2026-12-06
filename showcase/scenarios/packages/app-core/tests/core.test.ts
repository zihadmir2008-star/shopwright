import { describe, it, expect, beforeEach } from 'vitest';

import { formatCents, toCents } from '../src/money';
import { rateLimit, resetAllRateLimits, resetRateLimit } from '../src/rate-limit';

/**
 * The shared primitives every scenario application builds on.
 *
 * These are the pieces that are easy to get subtly wrong and expensive to get
 * wrong: money must never be a float, and the rate limiter must let exactly
 * the number of requests it promises through.
 */

describe('money is integer minor units', () => {
  it('converts an amount to cents', () => {
    expect(toCents(12.34)).toBe(1234);
  });

  it('rounds to the nearest cent rather than truncating', () => {
    expect(toCents(0.005)).toBe(1);
  });

  it('formats cents as currency', () => {
    expect(formatCents(1234, 'USD')).toBe('$12.34');
  });

  it('formats a different currency', () => {
    expect(formatCents(1234, 'EUR')).toBe('€12.34');
  });
});

describe('the rate limiter', () => {
  beforeEach(() => {
    resetAllRateLimits();
  });

  it('lets the first request through', () => {
    const result = rateLimit('client-1', 3, 60_000);
    expect(result.ok).toBe(true);
    expect(result.remaining).toBe(2);
  });

  it('lets exactly the limit through and refuses the next one', () => {
    expect(rateLimit('client-1', 3, 60_000).ok).toBe(true);
    expect(rateLimit('client-1', 3, 60_000).ok).toBe(true);
    const third = rateLimit('client-1', 3, 60_000);
    expect(third.ok).toBe(true);
    expect(third.remaining).toBe(0);

    const fourth = rateLimit('client-1', 3, 60_000);
    expect(fourth.ok).toBe(false);
    expect(fourth.remaining).toBe(0);
    expect(fourth.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('counts each client separately', () => {
    rateLimit('client-1', 1, 60_000);
    expect(rateLimit('client-1', 1, 60_000).ok).toBe(false);
    expect(rateLimit('client-2', 1, 60_000).ok).toBe(true);
  });

  it('starts a fresh window after the bucket is reset', () => {
    rateLimit('client-1', 1, 60_000);
    expect(rateLimit('client-1', 1, 60_000).ok).toBe(false);
    resetRateLimit('client-1');
    expect(rateLimit('client-1', 1, 60_000).ok).toBe(true);
  });
});
