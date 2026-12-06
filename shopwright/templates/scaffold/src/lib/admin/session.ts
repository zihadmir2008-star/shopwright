/**
 * Resolving the session of the current request.
 *
 * This is the only place that reads the session cookie, and it runs on the
 * server. The cookie carries a signed token; the signature is checked here,
 * and anything that does not verify resolves to no session at all. A guard
 * given no session refuses the request, so a forged or stale cookie buys
 * nothing.
 *
 * The secret is read from the server environment. When it is missing the
 * resolver returns no session, and the back-office is closed rather than
 * open.
 */

import { cookies } from 'next/headers';

import type { AdminSession } from './guard';
import { readSigningSecret, verifySessionToken } from './session-token';

/** The cookie the session is carried in. */
export const ADMIN_SESSION_COOKIE = 'shopwright_admin_session';

/**
 * The session of the current request, or null when there is none.
 *
 * Null is the answer for all of: no cookie, no signing secret, a bad
 * signature, an unknown role and an expired token.
 */
export async function getAdminSession(): Promise<AdminSession | null> {
  const secret = readSigningSecret();
  if (!secret) return null;

  const store = await cookies();
  const token = store.get(ADMIN_SESSION_COOKIE)?.value;
  if (!token) return null;

  return verifySessionToken(token, secret, Date.now());
}

/** Remove the session cookie. The caller must already have been admitted. */
export async function clearAdminSession(): Promise<void> {
  const store = await cookies();
  store.delete(ADMIN_SESSION_COOKIE);
}
