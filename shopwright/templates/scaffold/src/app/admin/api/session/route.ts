import { guardAdminRoute } from '@/lib/admin/guard';
import { getAdminSession } from '@/lib/admin/session';

/**
 * Who the caller is, if anybody.
 *
 * A route handler is reachable by anyone who knows the address, so it asks
 * the guard before it answers. A caller who is not admitted gets the
 * refusal — 401 when nobody is signed in, 403 when the account is not
 * allowed — and no information about the shop.
 */
export async function GET(): Promise<Response> {
  const session = await getAdminSession();
  const decision = guardAdminRoute(session, 'admin.access');

  if (!decision.allowed) {
    return Response.json(
      { error: decision.message, reason: decision.reason },
      { status: decision.status },
    );
  }

  return Response.json({
    userId: decision.session.userId,
    role: decision.role,
  });
}
