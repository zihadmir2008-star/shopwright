import {
  SESSION_TTL_SECONDS,
  hashSessionToken,
  newSessionToken,
  verifyPassword,
} from '@sc/app-core/session';
import { query, queryOne, withDb } from '@/db';

/**
 * Studio authentication.
 *
 * Password hashes are produced with scrypt. A successful sign-in creates a
 * random 256-bit token; only its SHA-256 hash is stored, and the plaintext
 * token is delivered once in an httpOnly cookie.
 */

export type StudioUser = {
  id: string;
  email: string;
  display_name: string;
  role: 'owner' | 'editor';
};

export async function signIn(
  email: string,
  password: string,
): Promise<{ token: string; user: StudioUser } | null> {
  // The lookup runs as a SECURITY DEFINER function so the password hashes are
  // never exposed to the table's own SELECT policies.
  const rows = await withDb(
    'app_runtime',
    async (client) =>
      (await client.query('SELECT * FROM app.authenticate_owner($1)', [email.trim()])).rows,
  );

  const record = rows[0] as
    | { id: string; email: string; password_hash: string; display_name: string; role: 'owner' | 'editor' }
    | undefined;
  if (!record) return null;

  const ok = await verifyPassword(password, record.password_hash);
  if (!ok) return null;

  const token = newSessionToken();
  const tokenHash = hashSessionToken(token);
  await withDb('pf_anon', async (client) => {
    await client.query(
      `INSERT INTO pf_sessions (owner_id, token_hash, expires_at)
       VALUES ($1, $2, now() + ($3 || ' seconds')::interval)`,
      [record.id, tokenHash, String(SESSION_TTL_SECONDS)],
    );
  });

  return {
    token,
    user: { id: record.id, email: record.email, display_name: record.display_name, role: record.role },
  };
}

export async function getSessionUser(token: string): Promise<StudioUser | null> {
  const tokenHash = hashSessionToken(token);
  const session = await queryOne<{ owner_id: string; expires_at: string }>(
    'pf_anon',
    `SELECT owner_id, expires_at FROM pf_sessions WHERE token_hash = $1`,
    [tokenHash],
    { sessionKey: tokenHash },
  );
  if (!session) return null;
  if (new Date(session.expires_at).getTime() <= Date.now()) return null;

  return queryOne<StudioUser>(
    'pf_staff',
    `SELECT id, email, display_name, role FROM pf_owners WHERE id = $1`,
    [session.owner_id],
    { userId: session.owner_id, appRole: 'pf_staff' },
  );
}

export async function signOut(token: string): Promise<void> {
  const tokenHash = hashSessionToken(token);
  await withDb(
    'pf_anon',
    async (client) => {
      await client.query('DELETE FROM pf_sessions WHERE token_hash = $1', [tokenHash]);
    },
    { sessionKey: tokenHash },
  );
}

export async function listSessionsForUser(userId: string): Promise<{ id: string }[]> {
  return query<{ id: string }>(
    'pf_staff',
    `SELECT id FROM pf_sessions WHERE owner_id = $1`,
    [userId],
    { userId, appRole: 'pf_staff' },
  );
}
