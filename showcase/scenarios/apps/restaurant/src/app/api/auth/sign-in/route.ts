import { jsonError, jsonOk, readJson } from '@sc/app-core/http';
import { SESSION_COOKIE, sessionCookieOptions } from '@sc/app-core/session';
import { signIn } from '@/lib/auth';

export async function POST(request: Request) {
  const body = await readJson(request);
  const email = typeof body?.email === 'string' ? body.email : '';
  const password = typeof body?.password === 'string' ? body.password : '';

  if (!email || !password) {
    return jsonError(400, 'missing_credentials', 'Email and password are required.');
  }

  const session = await signIn(email, password);
  if (!session) return jsonError(401, 'invalid_credentials', 'Those details did not match.');

  const options = sessionCookieOptions();
  const response = jsonOk({
    ok: true,
    user: { email: session.user.email, role: session.user.role, name: session.user.display_name },
  });
  response.headers.append(
    'Set-Cookie',
    `${SESSION_COOKIE}=${encodeURIComponent(session.token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${options.maxAge}`,
  );
  return response;
}
