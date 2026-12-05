import { cookies } from 'next/headers';
import { jsonError, jsonOk, readJson } from '@sc/app-core/http';
import { SESSION_COOKIE } from '@sc/app-core/session';
import { createApiKey, getSessionMember, revokeApiKey } from '@/lib/auth';

async function memberFromRequest() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? getSessionMember(token) : null;
}

export async function POST(request: Request) {
  const member = await memberFromRequest();
  if (!member) return jsonError(401, 'unauthenticated', 'Sign in to issue a key.');

  const body = await readJson(request);
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (!name || name.length > 60) {
    return jsonError(422, 'validation_failed', 'Give the key a name of 1 to 60 characters.');
  }

  const issued = await createApiKey({ memberId: member.id, name });
  if (!issued) return jsonError(500, 'issue_failed', 'The key could not be issued.');

  // The plaintext secret is returned exactly once and is never stored.
  return jsonOk({ ok: true, secret: issued.secret, prefix: issued.record.prefix });
}

export async function DELETE(request: Request) {
  const member = await memberFromRequest();
  if (!member) return jsonError(401, 'unauthenticated', 'Sign in to revoke a key.');

  const id = new URL(request.url).searchParams.get('id');
  if (!id) return jsonError(400, 'bad_request', 'Missing key id.');

  const revoked = await revokeApiKey(member.id, id);
  if (!revoked) return jsonError(404, 'not_found', 'That key is already revoked or does not exist.');

  return jsonOk({ ok: true });
}
