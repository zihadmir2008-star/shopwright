import { cookies } from 'next/headers';
import { jsonError, jsonOk, readJson } from '@sc/app-core/http';
import { SESSION_COOKIE } from '@sc/app-core/session';
import { getSessionUser } from '@/lib/auth';
import { setDishAvailability } from '@/lib/reservations';

/**
 * The kitchen board's write path.
 *
 * The session is checked here, on the server. The job title decides whether the
 * person may change availability at all — a host owns the book, the kitchen owns
 * the menu.
 */
export async function POST(request: Request) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const user = token ? await getSessionUser(token) : null;
  if (!user) return jsonError(401, 'unauthenticated', 'Sign in to change availability.');

  const body = await readJson(request);
  const itemId = typeof body?.itemId === 'string' ? body.itemId : '';
  const serviceDate = typeof body?.serviceDate === 'string' ? body.serviceDate : '';
  const status = body?.status;
  const note = typeof body?.note === 'string' ? body.note : '';

  if (!itemId || !serviceDate) {
    return jsonError(400, 'bad_request', 'A dish and a service date are required.');
  }
  if (status !== 'available' && status !== 'sold_out' && status !== 'pre_order_only') {
    return jsonError(422, 'validation_failed', 'Unknown availability status.');
  }

  const result = await setDishAvailability(itemId, serviceDate, status, note, user);
  if (!result.ok) return jsonError(403, 'forbidden', result.error);

  return jsonOk({ ok: true, itemId, serviceDate, status });
}
