import { jsonError, jsonOk, readJson } from '@sc/app-core/http';
import { submitContactMessage } from '@/lib/messages';

export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return jsonError(400, 'bad_request', 'Expected a JSON body.');

  const result = await submitContactMessage(body);
  if (!result.ok) {
    return jsonError(422, 'validation_failed', result.error, { fieldErrors: result.fieldErrors });
  }
  return jsonOk({ ok: true, id: result.id });
}
