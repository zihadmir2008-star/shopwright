import { createHash, randomBytes } from 'node:crypto';
import {
  SESSION_TTL_SECONDS,
  hashPassword,
  hashSessionToken,
  newSessionToken,
  verifyPassword,
} from '@sc/app-core/session';
import { query, queryOne, withDb } from '@/db';
import { ADMIN_CONNECTION_STRING } from '@/db';

/**
 * Member authentication for the AI SaaS scenario.
 *
 * A successful sign-in creates a random 256-bit token; only its SHA-256 hash
 * is stored, and the plaintext token is delivered once in an httpOnly cookie.
 */

export type Member = {
  id: string;
  workspace_id: string;
  email: string;
  display_name: string;
  role: 'owner' | 'admin' | 'developer' | 'billing' | 'viewer';
};

export async function signIn(
  email: string,
  password: string,
): Promise<{ token: string; member: Member } | null> {
  const rows = await withDb(
    'app_runtime',
    async (client) =>
      (await client.query('SELECT * FROM app.authenticate_member($1)', [email.trim()])).rows,
  );

  const record = rows[0] as
    | {
        id: string;
        workspace_id: string;
        email: string;
        display_name: string;
        role: Member['role'];
        password_hash: string;
      }
    | undefined;
  if (!record) return null;

  const ok = await verifyPassword(password, record.password_hash);
  if (!ok) return null;

  const token = newSessionToken();
  const tokenHash = hashSessionToken(token);
  await withDb('saas_anon', async (client) => {
    await client.query(
      `INSERT INTO saas_sessions (member_id, token_hash, expires_at)
       VALUES ($1, $2, now() + ($3 || ' seconds')::interval)`,
      [record.id, tokenHash, String(SESSION_TTL_SECONDS)],
    );
  });

  return {
    token,
    member: {
      id: record.id,
      workspace_id: record.workspace_id,
      email: record.email,
      display_name: record.display_name,
      role: record.role,
    },
  };
}

export async function getSessionMember(token: string): Promise<Member | null> {
  const tokenHash = hashSessionToken(token);
  const session = await queryOne<{ member_id: string; expires_at: string }>(
    'saas_anon',
    `SELECT member_id, expires_at FROM saas_sessions WHERE token_hash = $1`,
    [tokenHash],
    { sessionKey: tokenHash },
  );
  if (!session) return null;
  if (new Date(session.expires_at).getTime() <= Date.now()) return null;

  return queryOne<Member>(
    'saas_member',
    `SELECT id, workspace_id, email, display_name, role
     FROM saas_members WHERE id = $1`,
    [session.member_id],
    { userId: session.member_id, appRole: 'saas_member' },
  );
}

export async function signOut(token: string): Promise<void> {
  const tokenHash = hashSessionToken(token);
  await withDb(
    'saas_anon',
    async (client) => {
      await client.query('DELETE FROM saas_sessions WHERE token_hash = $1', [tokenHash]);
    },
    { sessionKey: tokenHash },
  );
}

/* -- API keys -------------------------------------------------------------- */

export type ApiKeyRecord = {
  id: string;
  workspace_id: string;
  name: string;
  prefix: string;
  revoked_at: string | null;
};

/**
 * Issues a key. The plaintext secret is returned exactly once and only its
 * SHA-256 hash is stored, so a database dump yields nothing usable.
 */
export async function createApiKey(input: {
  memberId: string;
  name: string;
}): Promise<{ record: ApiKeyRecord; secret: string } | null> {
  const secret = `sk_test_${randomBytes(24).toString('base64url')}`;
  const secretHash = createHash('sha256').update(secret).digest('hex');
  const prefix = secret.slice(0, 12);

  const rows = await query<ApiKeyRecord>(
    'saas_member',
    `INSERT INTO saas_api_keys (workspace_id, name, prefix, secret_hash, created_by)
     VALUES (app.current_workspace_id(), $1, $2, $3, $4)
     RETURNING id, workspace_id, name, prefix, revoked_at`,
    [input.name, prefix, secretHash, input.memberId],
    { userId: input.memberId, appRole: 'saas_member' },
  );

  const record = rows[0];
  if (!record) return null;
  return { record, secret };
}

export async function listApiKeys(memberId: string): Promise<ApiKeyRecord[]> {
  return query<ApiKeyRecord>(
    'saas_member',
    `SELECT id, workspace_id, name, prefix, revoked_at
     FROM saas_api_keys
     ORDER BY created_at DESC`,
    [],
    { userId: memberId, appRole: 'saas_member' },
  );
}

export async function revokeApiKey(memberId: string, keyId: string): Promise<boolean> {
  const rows = await query<{ id: string }>(
    'saas_member',
    `UPDATE saas_api_keys
     SET revoked_at = now()
     WHERE id = $1 AND workspace_id = app.current_workspace_id() AND revoked_at IS NULL
     RETURNING id`,
    [keyId],
    { userId: memberId, appRole: 'saas_member' },
  );
  return rows.length > 0;
}

/**
 * Resolves a presented key to its workspace. A revoked key resolves to nothing
 * — that is what makes revocation take effect immediately.
 */
export async function resolveApiKey(secret: string): Promise<ApiKeyRecord | null> {
  const secretHash = createHash('sha256').update(secret).digest('hex');
  const rows = await withDb(
    'app_runtime',
    async (client) =>
      (await client.query('SELECT * FROM app.resolve_api_key($1)', [secretHash])).rows,
  );
  const record = rows[0] as
    | { id: string; workspace_id: string; name: string; prefix: string; revoked_at: string | null }
    | undefined;
  if (!record || record.revoked_at) return null;
  return record;
}

/** Seed helper — the password hash is produced outside the transaction. */
export async function hashForSeed(password: string): Promise<string> {
  return hashPassword(password);
}

export { ADMIN_CONNECTION_STRING };
