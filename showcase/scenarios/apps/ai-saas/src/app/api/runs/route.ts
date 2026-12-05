import { cookies } from 'next/headers';
import { jsonError, jsonOk, readJson } from '@sc/app-core/http';
import { SESSION_COOKIE } from '@sc/app-core/session';
import { getSessionMember } from '@/lib/auth';
import { createRun } from '@/lib/platform';

export async function POST(request: Request) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const member = token ? await getSessionMember(token) : null;
  if (!member) return jsonError(401, 'unauthenticated', 'Sign in to run a job.');

  const body = await readJson(request);
  if (!body) return jsonError(400, 'bad_request', 'Expected a JSON body.');

  const result = await createRun({
    memberId: member.id,
    model: typeof body.model === 'string' ? body.model : '',
    prompt: typeof body.prompt === 'string' ? body.prompt : '',
  });

  if (!result.ok) {
    return jsonError(result.code === 'quota_exceeded' ? 429 : 422, result.code, result.error, {
      entitlement: result.entitlement,
    });
  }

  return jsonOk({ ok: true, runId: result.run.id, entitlement: result.entitlement });
}
