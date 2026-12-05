import { jsonError, jsonOk, readJson } from '@sc/app-core/http';
import { createReservation } from '@/lib/reservations';

/**
 * Take a table.
 *
 * The client sends a date, a slot, a party size and who to contact. It sends
 * nothing about availability — the booking transaction decides.
 */
export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return jsonError(400, 'bad_request', 'Expected a JSON body.');

  const result = await createReservation(body);

  if (!result.ok) {
    const status = result.code === 'invalid' ? 422 : result.code === 'rate_limited' ? 429 : 409;
    return jsonError(status, result.code, result.error, {
      fieldErrors: result.fieldErrors,
      alternatives: result.alternatives,
    });
  }

  // The cancel token is returned once, to the guest who made the booking.
  return jsonOk({
    ok: true,
    reference: result.reference,
    cancelToken: result.cancelToken,
    serviceDate: result.serviceDate,
    startsAt: result.startsAt,
    partySize: result.partySize,
  });
}
