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
  if (!session) {
    return jsonError(401, 'invalid_credentials', 'That email and password do not match.');
  }

  const response = jsonOk({ ok: true, user: session.user });
  response.headers.append(
    'Set-Cookie',
    `${SESSION_COOKIE}=${encodeURIComponent(session.token)}; ${serializeCookie(sessionCookieOptions())}`,
  );
  return response;
}

function serializeCookie(options: {
  httpOnly: boolean;
  sameSite: string;
  secure: boolean;
  path: string;
  maxAge: number;
}): string {
  return [
    'HttpOnly',
    `SameSite=${options.sameSite}`,
    options.secure ? 'Secure' : '',
    `Path=${options.path}`,
    `Max-Age=${options.maxAge}`,
  ]
    .filter(Boolean)
    .join('; ');
}
