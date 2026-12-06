'use server';

import { guardAdminAction } from '@/lib/admin/guard';
import { clearAdminSession, getAdminSession } from '@/lib/admin/session';

/**
 * Sign the staff member out.
 *
 * A server action runs on the server, but it still runs on behalf of a
 * request, and that request may come from anyone. The action therefore
 * asks the guard whether the caller is admitted before it does anything. A
 * refusal is thrown, so the body of the action never runs and the session
 * cookie is never cleared for a caller who was not signed in to begin with.
 */
export async function signOutAdmin(): Promise<void> {
  const session = await getAdminSession();
  guardAdminAction(session, 'admin.access');
  await clearAdminSession();
}
