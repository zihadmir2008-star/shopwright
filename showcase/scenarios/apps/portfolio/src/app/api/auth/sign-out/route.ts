import { jsonOk } from '@sc/app-core/http';
import { SESSION_COOKIE, sessionCookieOptions } from '@sc/app-core/session';
import { readCookie } from '@sc/app-core/http';
import { signOut } from '@/lib/auth';

export async function POST(request: Request) {
  const token = readCookie(request, SESSION_COOKIE);
  if (token) await signOut(token);

  const options = sessionCookieOptions(0);
  const response = jsonOk({ ok: true });
  response.headers.append(
    'Set-Cookie',
    `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`,
  );
  void options;
  return response;
}
