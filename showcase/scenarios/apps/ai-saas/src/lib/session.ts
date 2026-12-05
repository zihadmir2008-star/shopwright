import { cookies } from 'next/headers';
import { SESSION_COOKIE } from '@sc/app-core/session';
import { getSessionMember, type Member } from './auth';

/**
 * Reads the signed-in member from the request cookie.
 *
 * The console is a separate surface from the marketing site: it is behind a
 * session, and every query it runs is scoped by RLS to that member's
 * workspace.
 */
export async function currentMember(): Promise<Member | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return getSessionMember(token);
}
