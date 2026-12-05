import { jsonError, jsonOk, readJson } from '@sc/app-core/http';
import { requestViewing } from '@/lib/viewings';

export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return jsonError(400, 'bad_request', 'Expected a JSON body.');

  const result = await requestViewing(body);
  if (!result.ok) {
    const status = result.code === 'invalid' ? 422 : result.code === 'rate_limited' ? 429 : 404;
    return jsonError(status, result.code, result.error, { fieldErrors: result.fieldErrors });
  }
  return jsonOk({ ok: true, id: result.id });
}
