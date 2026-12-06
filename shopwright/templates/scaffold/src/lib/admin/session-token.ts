/**
 * The signed session token.
 *
 * The back-office trusts a role because the server signed it, not because
 * the browser sent it. The token carries the subject, the role and an
 * expiry, and the signature is computed with HMAC-SHA256 over the payload
 * using a secret that never leaves the server.
 *
 * The verification is deliberately dull: a token that does not parse, does
 * not verify, names no known role or has expired is refused. There is no
 * default secret, so a deployment that forgets to set one refuses every
 * session rather than accepting every session.
 *
 * This module has no framework dependency, so it can be driven from a test
 * without a request.
 */

import { createHmac, timingSafeEqual } from 'node:crypto';

import { isRole } from './permissions';
import type { AdminSession } from './guard';

export type SessionPayload = {
  /** The user id. */
  sub: string;
  /** The role the server granted. */
  role: string;
  /** The expiry, in seconds since the epoch. */
  exp: number;
};

/** The shortest secret that is accepted. */
export const MINIMUM_SECRET_LENGTH = 32;

/**
 * The signing secret, or null when there is none that can be trusted.
 *
 * A missing or short secret is a refusal, not a warning: without it no
 * session can be verified, and every request is refused.
 */
export function readSigningSecret(
  env: Record<string, string | undefined> = process.env,
): string | null {
  const value = env.SESSION_SECRET;
  if (typeof value !== 'string' || value.length < MINIMUM_SECRET_LENGTH) return null;
  return value;
}

function sign(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(payload).digest('base64url');
}

/** Sign a session payload into a token the server can verify later. */
export function signSession(payload: SessionPayload, secret: string): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  return `${body}.${sign(body, secret)}`;
}

/**
 * Verify a token and return the session it carries.
 *
 * Returns null when the token cannot be trusted. The comparison is done in
 * constant time, so a caller cannot learn the signature by guessing.
 */
export function verifySessionToken(
  token: string,
  secret: string,
  now: number = Date.now(),
): AdminSession | null {
  if (typeof token !== 'string' || !token) return null;

  const separator = token.indexOf('.');
  if (separator <= 0) return null;
  const body = token.slice(0, separator);
  const signature = token.slice(separator + 1);
  if (!body || !signature) return null;

  const expected = Buffer.from(sign(body, secret), 'utf8');
  const received = Buffer.from(signature, 'utf8');
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;

  let payload: SessionPayload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
  } catch {
    return null;
  }

  if (!payload || typeof payload !== 'object') return null;
  if (typeof payload.sub !== 'string' || !payload.sub) return null;
  if (!isRole(payload.role)) return null;
  if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) return null;
  if (payload.exp * 1000 <= now) return null;

  return { userId: payload.sub, role: payload.role };
}
