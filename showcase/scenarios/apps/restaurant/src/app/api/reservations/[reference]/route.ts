import { jsonError, jsonOk, readJson } from '@sc/app-core/http';
import { cancelReservation, lookupReservation } from '@/lib/reservations';

/**
 * Find or change one booking.
 *
 * GET publishes the reference, so the row policy lets the public read exactly
 * the booking that carries it. POST additionally requires the cancel token, so
 * reading a booking and changing it are two different capabilities.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ reference: string }> },
) {
  const { reference } = await params;
  const reservation = await lookupReservation(reference);
  if (!reservation) return jsonError(404, 'not_found', 'No booking with that reference.');
  return jsonOk({ ok: true, reservation });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ reference: string }> },
) {
  const { reference } = await params;
  const body = await readJson(request);
  const token = typeof body?.cancelToken === 'string' ? body.cancelToken : '';

  const result = await cancelReservation(reference, token);
  if (!result.ok) {
    const status = result.code === 'not_found' ? 404 : 409;
    return jsonError(status, result.code, result.error);
  }
  return jsonOk({ ok: true, reference: result.reference, status: result.status });
}
