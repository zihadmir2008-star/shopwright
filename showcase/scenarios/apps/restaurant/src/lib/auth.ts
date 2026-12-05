import {
  SESSION_TTL_SECONDS,
  hashSessionToken,
  newSessionToken,
  verifyPassword,
} from '@sc/app-core/session';
import { query, queryOne, withDb } from '@/db';

/**
 * Restaurant staff authentication.
 *
 * Password hashes are produced with scrypt. A successful sign-in creates a
 * random 256-bit token; only its SHA-256 hash is stored, and the plaintext
 * token is delivered once in an httpOnly cookie.
 *
 * The staff role in the database is not the same thing as the job title. The
 * database knows `rest_staff` and `rest_owner`; the table knows owner,
 * manager and host. The job title decides what a person may do at the app
 * layer (the host owns the book, the kitchen owns the menu), and the database
 * role decides which rows exist at all.
 */

export type StaffRole = 'owner' | 'manager' | 'host';

export type StaffUser = {
  id: string;
  email: string;
  display_name: string;
  role: StaffRole;
};

export async function signIn(
  email: string,
  password: string,
): Promise<{ token: string; user: StaffUser } | null> {
  // The lookup runs as a SECURITY DEFINER function so the password hashes are
  // never exposed to the staff table's own SELECT policies.
  const rows = await withDb(
    'app_runtime',
    async (client) =>
      (await client.query('SELECT * FROM app.authenticate_staff($1)', [email.trim()])).rows,
  );

  const record = rows[0] as
    | {
        id: string;
        email: string;
        password_hash: string;
        display_name: string;
        role: StaffRole;
      }
    | undefined;
  if (!record) return null;

  const ok = await verifyPassword(password, record.password_hash);
  if (!ok) return null;

  const token = newSessionToken();
  const tokenHash = hashSessionToken(token);
  await withDb('rest_anon', async (client) => {
    await client.query(
      `INSERT INTO rest_sessions (owner_id, token_hash, expires_at)
       VALUES ($1, $2, now() + ($3 || ' seconds')::interval)`,
      [record.id, tokenHash, String(SESSION_TTL_SECONDS)],
    );
  });

  return {
    token,
    user: {
      id: record.id,
      email: record.email,
      display_name: record.display_name,
      role: record.role,
    },
  };
}

export async function getSessionUser(token: string): Promise<StaffUser | null> {
  const tokenHash = hashSessionToken(token);
  const session = await queryOne<{ owner_id: string; expires_at: string }>(
    'rest_anon',
    `SELECT owner_id, expires_at FROM rest_sessions WHERE token_hash = $1`,
    [tokenHash],
    { sessionKey: tokenHash },
  );
  if (!session) return null;
  if (new Date(session.expires_at).getTime() <= Date.now()) return null;

  return queryOne<StaffUser>(
    'rest_staff',
    `SELECT id, email, display_name, role FROM rest_staff WHERE id = $1`,
    [session.owner_id],
    { userId: session.owner_id, appRole: 'rest_staff' },
  );
}

export async function signOut(token: string): Promise<void> {
  const tokenHash = hashSessionToken(token);
  await withDb(
    'rest_anon',
    async (client) => {
      await client.query('DELETE FROM rest_sessions WHERE token_hash = $1', [tokenHash]);
    },
    { sessionKey: tokenHash },
  );
}

/**
 * The staff list. The column grant on rest_staff stops the password hash
 * from being readable at all, so this query must name its columns.
 */
export async function listStaff(): Promise<StaffUser[]> {
  return query<StaffUser>(
    'rest_staff',
    `SELECT id, email, display_name, role FROM rest_staff ORDER BY display_name ASC`,
    [],
    { appRole: 'rest_staff' },
  );
}
