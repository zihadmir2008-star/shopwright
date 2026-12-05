import { jsonOk } from '@sc/app-core/http';
import { SESSION_COOKIE } from '@sc/app-core/session';
import { readCookie } from '@sc/app-core/http';
import { signOut } from '@/lib/auth';

export async function POST(request: Request) {
  const token = readCookie(request, SESSION_COOKIE);
  if (token) await signOut(token);

  const response = jsonOk({ ok: true });
  response.headers.append('Set-Cookie', `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);
  return response;
}
