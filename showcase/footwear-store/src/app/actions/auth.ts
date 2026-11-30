'use server';

import { randomBytes, createHash } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { query, queryOne } from '@/db/client';
import {
  clearSessionCookie,
  createSession,
  destroySession,
  setSessionCookie,
  verifyPassword,
} from '@/lib/auth';
import { hashPassword } from '@/lib/password';
import { mergeGuestCart } from '@/lib/cart';

export type AuthState = { ok: boolean; message?: string; fieldErrors?: Record<string, string> };

const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address.');
const passwordSchema = z
  .string()
  .min(10, 'Use at least 10 characters.')
  .max(200, 'That password is too long.');

function nextFrom(formData: FormData): string {
  const raw = formData.get('next');
  if (typeof raw !== 'string' || !raw.startsWith('/') || raw.startsWith('//')) return '/account';
  return raw;
}

export async function registerAction(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const schema = z.object({
    firstName: z.string().trim().min(1, 'Enter your first name.').max(80),
    lastName: z.string().trim().min(1, 'Enter your last name.').max(80),
    email: emailSchema,
    password: passwordSchema,
  });

  const parsed = schema.safeParse({
    firstName: formData.get('firstName'),
    lastName: formData.get('lastName'),
    email: formData.get('email'),
    password: formData.get('password'),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'form');
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { ok: false, message: 'Please correct the highlighted fields.', fieldErrors };
  }

  const { firstName, lastName, email, password } = parsed.data;

  const existing = await queryOne<{ id: string }>(
    'app_anon',
    'SELECT id FROM profiles WHERE email = $1',
    [email],
  );
  if (existing) {
    return {
      ok: false,
      message: 'An account already exists with that email address.',
      fieldErrors: { email: 'An account already exists with that email address.' },
    };
  }

  const userId = crypto.randomUUID();
  const passwordHash = await hashPassword(password);

  await query(
    'app_service',
    `INSERT INTO profiles (id, email, password_hash, first_name, last_name, is_active, email_verified_at)
     VALUES ($1,$2,$3,$4,$5,true, now())`,
    [userId, email, passwordHash, firstName, lastName],
  );

  const role = await queryOne<{ id: string }>(
    'app_service',
    `SELECT id FROM roles WHERE code = 'customer'`,
  );
  if (role) {
    await query('app_service', 'INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2)', [
      userId,
      role.id,
    ]);
  }

  const { token, expiresAt } = await createSession(userId);
  await setSessionCookie(token, expiresAt);

  const session = await queryOne<{ id: string }>(
    'app_service',
    'SELECT id FROM profiles WHERE id = $1',
    [userId],
  );
  if (session) {
    const { getSession } = await import('@/lib/auth');
    const s = await getSession();
    if (s) await mergeGuestCart(s);
  }

  revalidatePath('/account');
  redirect(nextFrom(formData));
}

export async function loginAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const schema = z.object({ email: emailSchema, password: z.string().min(1, 'Enter your password.') });
  const parsed = schema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });

  if (!parsed.success) {
    return { ok: false, message: 'Enter your email address and password.' };
  }

  const profile = await queryOne<{
    id: string;
    password_hash: string;
    is_active: boolean;
  }>('app_service', 'SELECT id, password_hash, is_active FROM profiles WHERE email = $1', [
    parsed.data.email,
  ]);

  // Always run a hash comparison so a missing account and a wrong password take
  // a similar amount of time.
  const stored = profile?.password_hash ?? 'scrypt$AAAA$AAAA';
  const valid = await verifyPassword(parsed.data.password, stored);

  if (!profile || !valid) {
    return { ok: false, message: 'That email address and password do not match an account.' };
  }
  if (!profile.is_active) {
    return { ok: false, message: 'This account has been closed. Write to us and we will help.' };
  }

  const { token, expiresAt } = await createSession(profile.id);
  await setSessionCookie(token, expiresAt);

  const { getSession } = await import('@/lib/auth');
  const session = await getSession();
  if (session) await mergeGuestCart(session);

  revalidatePath('/account');
  redirect(nextFrom(formData));
}

export async function logoutAction(): Promise<void> {
  const { cookies } = await import('next/headers');
  const store = await cookies();
  const token = store.get('cairn_session')?.value;
  if (token) await destroySession(token);
  await clearSessionCookie();
  revalidatePath('/');
  redirect('/');
}

export async function requestPasswordResetAction(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = z.string().trim().toLowerCase().email().safeParse(formData.get('email'));
  if (!parsed.success) {
    return { ok: false, message: 'Enter the email address on your account.' };
  }

  const profile = await queryOne<{ id: string }>(
    'app_service',
    'SELECT id FROM profiles WHERE email = $1',
    [parsed.data],
  );

  // Always report success — revealing whether an address exists would leak
  // account information to anyone who guessed an email.
  if (profile) {
    const token = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(token).digest('hex');
    await query(
      'app_service',
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
       VALUES ($1,$2, now() + interval '1 hour')`,
      [profile.id, tokenHash],
    );
  }

  return {
    ok: true,
    message:
      'If that address has an account, a reset link is on its way. The link expires in one hour.',
  };
}
