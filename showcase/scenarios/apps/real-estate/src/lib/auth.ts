import {
  SESSION_TTL_SECONDS,
  hashSessionToken,
  newSessionToken,
  verifyPassword,
} from '@sc/app-core/session';
import { queryOne, withDb } from '@/db';

/**
 * Agent authentication.
 *
 * Password hashes are scrypt. A sign-in creates a random 256-bit token; only
 * its SHA-256 hash is stored, and the plaintext token is delivered once in an
 * httpOnly cookie.
 */

export type AgentUser = {
  id: string;
  display_name: string;
  email: string;
  title: string;
  role: 'agent' | 'broker' | 'owner';
};

export async function signIn(
  email: string,
  password: string,
): Promise<{ token: string; user: AgentUser } | null> {
  // The lookup runs as a SECURITY DEFINER function so the password hashes are
  // never exposed to the agents table's own SELECT policies.
  const rows = await withDb(
    'app_runtime',
    async (client) =>
      (await client.query('SELECT * FROM app.authenticate_agent($1)', [email.trim()])).rows,
  );

  const record = rows[0] as
    | {
        id: string;
        display_name: string;
        email: string;
        title: string;
        role: AgentUser['role'];
        password_hash: string;
      }
    | undefined;
  if (!record) return null;

  const ok = await verifyPassword(password, record.password_hash);
  if (!ok) return null;

  const token = newSessionToken();
  const tokenHash = hashSessionToken(token);
  await withDb('re_anon', async (client) => {
    await client.query(
      `INSERT INTO re_agent_sessions (agent_id, token_hash, expires_at)
       VALUES ($1, $2, now() + ($3 || ' seconds')::interval)`,
      [record.id, tokenHash, String(SESSION_TTL_SECONDS)],
    );
  });

  return {
    token,
    user: {
      id: record.id,
      display_name: record.display_name,
      email: record.email,
      title: record.title,
      role: record.role,
    },
  };
}

export async function getSessionAgent(token: string): Promise<AgentUser | null> {
  const tokenHash = hashSessionToken(token);
  const session = await queryOne<{ agent_id: string; expires_at: string }>(
    're_anon',
    'SELECT agent_id, expires_at FROM re_agent_sessions WHERE token_hash = $1',
    [tokenHash],
    { sessionKey: tokenHash },
  );
  if (!session) return null;
  if (new Date(session.expires_at).getTime() <= Date.now()) return null;

  return queryOne<AgentUser>(
    're_agent',
    `SELECT id, display_name, email, title, role FROM re_agents WHERE id = $1`,
    [session.agent_id],
    { userId: session.agent_id, appRole: 're_agent' },
  );
}

export async function signOut(token: string): Promise<void> {
  const tokenHash = hashSessionToken(token);
  await withDb(
    're_anon',
    async (client) => {
      await client.query('DELETE FROM re_agent_sessions WHERE token_hash = $1', [tokenHash]);
    },
    { sessionKey: tokenHash },
  );
}
