import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * Password reset tokens.
 *
 * A reset token is a bearer secret: anyone who holds it can take over the
 * account. Two rules follow from that, and both are enforced here rather than
 * left to the caller:
 *
 * 1. **Only the hash is stored.** The token that is emailed is never written
 *    down. A leaked database does not hand over anybody's account.
 * 2. **A token works exactly once.** The first use marks it spent; every use
 *    after that is refused, even if it arrives a second later and even if it
 *    is the same request being retried by a proxy.
 *
 * The store is injected, so the rules can be exercised without a database.
 */

/** One reset token, as it is stored. */
export type ResetTokenRecord = {
  /** The HMAC of the token. The token itself is never stored. */
  tokenHash: string;
  userId: string;
  /** ISO timestamp. */
  expiresAt: string;
  /** ISO timestamp of the first use, or null while the token is unused. */
  usedAt: string | null;
};

export interface ResetTokenStore {
  insert(record: ResetTokenRecord): void;
  findByHash(tokenHash: string): ResetTokenRecord | undefined;
  /** Mark the token spent. Returns false when it was already spent. */
  markUsed(tokenHash: string, at: string): boolean;
}

export class InMemoryResetTokenStore implements ResetTokenStore {
  private readonly tokens = new Map<string, ResetTokenRecord>();

  insert(record: ResetTokenRecord): void {
    this.tokens.set(record.tokenHash, { ...record });
  }

  findByHash(tokenHash: string): ResetTokenRecord | undefined {
    const record = this.tokens.get(tokenHash);
    return record ? { ...record } : undefined;
  }

  markUsed(tokenHash: string, at: string): boolean {
    const record = this.tokens.get(tokenHash);
    if (!record) return false;
    if (record.usedAt !== null) return false;
    record.usedAt = at;
    return true;
  }
}

/** The hash of a token. The server secret makes the hash unguessable. */
export function hashResetToken(token: string, secret: string): string {
  return createHmac('sha256', secret).update(token, 'utf8').digest('hex');
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left, 'utf8');
  const b = Buffer.from(right, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** Why a reset token was refused. */
export type ResetTokenFailure = 'unknown_token' | 'already_used' | 'expired';

export type ResetTokenResult =
  | { ok: true; userId: string }
  | { ok: false; reason: ResetTokenFailure };

export type ResetTokenDeps = {
  store: ResetTokenStore;
  /** The server secret. The token hash is useless without it. */
  secret: string;
  /** How long a token stays valid, in milliseconds. */
  ttlMs?: number;
};

/**
 * Issue a token.
 *
 * The token is returned to the caller — which is the code that emails it — and
 * only its hash is stored.
 */
export function issueResetToken(
  deps: ResetTokenDeps,
  userId: string,
  now: Date = new Date(),
): { token: string; expiresAt: string } {
  const token = randomBytes(32).toString('hex');
  const ttlMs = deps.ttlMs ?? 60 * 60 * 1000;
  const expiresAt = new Date(now.getTime() + ttlMs).toISOString();

  deps.store.insert({
    tokenHash: hashResetToken(token, deps.secret),
    userId,
    expiresAt,
    usedAt: null,
  });

  return { token, expiresAt };
}

/**
 * Redeem a token.
 *
 * The first call succeeds and marks the token spent. Every later call is
 * refused with `already_used` — that is the reuse defence.
 */
export function consumeResetToken(
  deps: ResetTokenDeps,
  token: string,
  now: Date = new Date(),
): ResetTokenResult {
  const tokenHash = hashResetToken(token, deps.secret);
  const record = deps.store.findByHash(tokenHash);
  if (!record) return { ok: false, reason: 'unknown_token' };

  // The hash is compared in constant time. It is a lookup by an exact key, so
  // this is belt and braces, but the cost is nothing.
  if (!safeEqual(record.tokenHash, tokenHash)) {
    return { ok: false, reason: 'unknown_token' };
  }

  if (record.usedAt !== null) return { ok: false, reason: 'already_used' };

  const expiry = Date.parse(record.expiresAt);
  if (Number.isNaN(expiry) || expiry <= now.getTime()) {
    return { ok: false, reason: 'expired' };
  }

  if (!deps.store.markUsed(tokenHash, now.toISOString())) {
    return { ok: false, reason: 'already_used' };
  }

  return { ok: true, userId: record.userId };
}
