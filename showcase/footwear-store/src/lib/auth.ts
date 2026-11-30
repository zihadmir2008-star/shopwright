import 'server-only';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { createHash, randomBytes } from 'node:crypto';
import { query, queryOne, type DbRole } from '@/db/client';

export { hashPassword, verifyPassword } from './password';

export const SESSION_COOKIE = 'cairn_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14;

/* ------------------------------------------------------------------ */
/* Roles & permissions                                                 */
/* ------------------------------------------------------------------ */

/** Application role code -> the Postgres scoped role that enforces it. */
export const ROLE_TO_DB_ROLE: Record<string, DbRole> = {
  customer: 'app_customer',
  owner: 'app_staff_owner',
  super_admin: 'app_staff_admin',
  admin: 'app_staff_admin',
  product_manager: 'app_staff_product',
  order_manager: 'app_staff_order',
  content_editor: 'app_staff_content',
  support_staff: 'app_staff_support',
};

export const STAFF_ROLE_CODES = [
  'owner',
  'super_admin',
  'admin',
  'product_manager',
  'order_manager',
  'content_editor',
  'support_staff',
] as const;

export type StaffRoleCode = (typeof STAFF_ROLE_CODES)[number];

export type Session = {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  roles: string[];
  isStaff: boolean;
  permissions: string[];
};

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function baseRole(roleCodes: string[]): DbRole {
  for (const code of STAFF_ROLE_CODES) {
    if (roleCodes.includes(code)) {
      return ROLE_TO_DB_ROLE[code];
    }
  }
  return 'app_customer';
}

/** The Postgres role that should be active for this session. */
export function dbRoleFor(session: Session | null): DbRole {
  if (!session) return 'app_anon';
  return baseRole(session.roles);
}

/**
 * The full database context for a request: which Postgres role to assume and
 * which application role code the permission matrix should be evaluated
 * against. The highest-privilege staff role the user holds wins.
 */
export function dbContextFor(session: Session | null): {
  role: DbRole;
  ctx: { userId: string; appRole: string };
} {
  if (!session) return { role: 'app_anon', ctx: { userId: '', appRole: 'anonymous' } };
  const appRole = STAFF_ROLE_CODES.find((code) => session.roles.includes(code)) ?? 'customer';
  return {
    role: ROLE_TO_DB_ROLE[appRole],
    ctx: { userId: session.userId, appRole },
  };
}

/* ------------------------------------------------------------------ */
/* Session lifecycle                                                   */
/* ------------------------------------------------------------------ */

export async function createSession(userId: string): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  const headerList = await headers();
  const ua = headerList.get('user-agent')?.slice(0, 300) ?? null;
  const forwarded = headerList.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null;

  await query(
    'app_service',
    `INSERT INTO sessions (user_id, token_hash, user_agent, ip_address, expires_at)
     VALUES ($1, $2, $3, $4, $5)`,
    [userId, hashToken(token), ua, forwarded, expiresAt],
  );

  return { token, expiresAt };
}

export async function readSession(token: string): Promise<Session | null> {
  const row = await queryOne<{
    id: string;
    user_id: string;
    email: string;
    first_name: string;
    last_name: string;
    expires_at: Date;
    is_active: boolean;
  }>(
    'app_service',
    `SELECT s.id, s.user_id, s.expires_at, p.email, p.first_name, p.last_name, p.is_active
       FROM sessions s
       JOIN profiles p ON p.id = s.user_id
      WHERE s.token_hash = $1`,
    [hashToken(token)],
  );

  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) return null;
  if (!row.is_active) return null;

  const roleRows = await query<{ code: string }>(
    'app_service',
    `SELECT r.code
       FROM user_roles ur
       JOIN roles r ON r.id = ur.role_id
      WHERE ur.user_id = $1`,
    [row.user_id],
  );
  const roles = roleRows.map((r) => r.code);

  const permRows = await query<{ permission_code: string }>(
    'app_service',
    `SELECT DISTINCT rp.permission_code
       FROM user_roles ur
       JOIN role_permissions rp ON rp.role_id = ur.role_id
      WHERE ur.user_id = $1`,
    [row.user_id],
  );

  return {
    userId: row.user_id,
    email: row.email,
    firstName: row.first_name,
    lastName: row.last_name,
    roles,
    isStaff: roles.some((r) => (STAFF_ROLE_CODES as readonly string[]).includes(r)),
    permissions: permRows.map((p) => p.permission_code),
  };
}

/** Reads the session from the request cookie. Returns null when signed out. */
export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return readSession(token);
}

export async function destroySession(token: string): Promise<void> {
  await query('app_service', 'DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]);
}

export async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, '', { httpOnly: true, path: '/', maxAge: 0 });
}

/* ------------------------------------------------------------------ */
/* Guards                                                             */
/* ------------------------------------------------------------------ */

/**
 * Guards.
 *
 * These redirect rather than throw: a layout and its page render in parallel,
 * so a thrown error in the page surfaces as a 500 before the layout's own
 * redirect can take effect.
 */
export async function requireUser(nextPath = '/account'): Promise<Session> {
  const session = await getSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  return session;
}

export async function requireStaff(permission?: string): Promise<Session> {
  const session = await getSession();
  if (!session || !session.isStaff) redirect('/login?next=%2Fadmin');
  if (permission && !session.permissions.includes(permission)) {
    redirect(`/admin/forbidden?permission=${encodeURIComponent(permission)}`);
  }
  return session;
}

export class UnauthorizedError extends Error {
  readonly status = 401;
}
export class ForbiddenError extends Error {
  readonly status = 403;
}
