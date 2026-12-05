import {
  SESSION_TTL_SECONDS,
  hashSessionToken,
  newSessionToken,
  verifyPassword,
} from '@sc/app-core/session';
import { queryOne, withDb } from '@/db';

/**
 * Two account types, two session tables.
 *
 * A maker signs in to the seller dashboard; a buyer signs in to check out. They
 * are different identities with different scopes, and the database roles
 * (`mk_seller` and `mk_anon`) decide what each may read.
 */

export type SellerMember = {
  id: string;
  seller_id: string;
  email: string;
  display_name: string;
  role: 'owner' | 'manager';
};

export type Buyer = {
  id: string;
  email: string;
  display_name: string;
};

export async function sellerSignIn(
  email: string,
  password: string,
): Promise<{ token: string; member: SellerMember } | null> {
  const rows = await withDb(
    'app_runtime',
    async (client) =>
      (await client.query('SELECT * FROM app.authenticate_seller_member($1)', [email.trim()])).rows,
  );

  const record = rows[0] as
    | {
        id: string;
        seller_id: string;
        email: string;
        display_name: string;
        role: 'owner' | 'manager';
        password_hash: string;
      }
    | undefined;
  if (!record) return null;

  if (!(await verifyPassword(password, record.password_hash))) return null;

  const token = newSessionToken();
  await withDb('mk_anon', async (client) => {
    await client.query(
      `INSERT INTO mk_seller_sessions (seller_member_id, token_hash, expires_at)
       VALUES ($1, $2, now() + ($3 || ' seconds')::interval)`,
      [record.id, hashSessionToken(token), String(SESSION_TTL_SECONDS)],
    );
  });

  return {
    token,
    member: {
      id: record.id,
      seller_id: record.seller_id,
      email: record.email,
      display_name: record.display_name,
      role: record.role,
    },
  };
}

export async function getSellerSession(token: string): Promise<SellerMember | null> {
  const tokenHash = hashSessionToken(token);
  const session = await queryOne<{ seller_member_id: string; expires_at: string }>(
    'mk_anon',
    'SELECT seller_member_id, expires_at FROM mk_seller_sessions WHERE token_hash = $1',
    [tokenHash],
    { sessionKey: tokenHash },
  );
  if (!session) return null;
  if (new Date(session.expires_at).getTime() <= Date.now()) return null;

  return queryOne<SellerMember>(
    'mk_seller',
    `SELECT id, seller_id, email, display_name, role
     FROM mk_seller_members WHERE id = $1`,
    [session.seller_member_id],
    { userId: session.seller_member_id, appRole: 'mk_seller' },
  );
}

export async function sellerSignOut(token: string): Promise<void> {
  const tokenHash = hashSessionToken(token);
  await withDb(
    'mk_anon',
    async (client) => {
      await client.query('DELETE FROM mk_seller_sessions WHERE token_hash = $1', [tokenHash]);
    },
    { sessionKey: tokenHash },
  );
}

export async function buyerSignIn(
  email: string,
  password: string,
): Promise<{ token: string; buyer: Buyer } | null> {
  const rows = await withDb(
    'app_runtime',
    async (client) =>
      (await client.query('SELECT * FROM app.authenticate_buyer($1)', [email.trim()])).rows,
  );

  const record = rows[0] as
    | { id: string; email: string; display_name: string; password_hash: string }
    | undefined;
  if (!record) return null;

  if (!(await verifyPassword(password, record.password_hash))) return null;

  const token = newSessionToken();
  await withDb('mk_anon', async (client) => {
    await client.query(
      `INSERT INTO mk_buyer_sessions (buyer_id, token_hash, expires_at)
       VALUES ($1, $2, now() + ($3 || ' seconds')::interval)`,
      [record.id, hashSessionToken(token), String(SESSION_TTL_SECONDS)],
    );
  });

  return {
    token,
    buyer: { id: record.id, email: record.email, display_name: record.display_name },
  };
}

export async function getBuyerSession(token: string): Promise<Buyer | null> {
  const tokenHash = hashSessionToken(token);
  const session = await queryOne<{ buyer_id: string; expires_at: string }>(
    'mk_anon',
    'SELECT buyer_id, expires_at FROM mk_buyer_sessions WHERE token_hash = $1',
    [tokenHash],
    { sessionKey: tokenHash },
  );
  if (!session) return null;
  if (new Date(session.expires_at).getTime() <= Date.now()) return null;

  return queryOne<Buyer>(
    'mk_anon',
    'SELECT id, email, display_name FROM mk_buyers WHERE id = $1',
    [session.buyer_id],
    { userId: session.buyer_id, appRole: 'mk_anon' },
  );
}

export async function buyerSignOut(token: string): Promise<void> {
  const tokenHash = hashSessionToken(token);
  await withDb(
    'mk_anon',
    async (client) => {
      await client.query('DELETE FROM mk_buyer_sessions WHERE token_hash = $1', [tokenHash]);
    },
    { sessionKey: tokenHash },
  );
}

export type Operator = {
  id: string;
  email: string;
  display_name: string;
  role: 'operator' | 'trust_safety' | 'finance';
};

export async function operatorSignIn(
  email: string,
  password: string,
): Promise<{ token: string; operator: Operator } | null> {
  const rows = await withDb(
    'app_runtime',
    async (client) =>
      (await client.query('SELECT * FROM app.authenticate_operator($1)', [email.trim()])).rows,
  );

  const record = rows[0] as
    | {
        id: string;
        email: string;
        display_name: string;
        role: Operator['role'];
        password_hash: string;
      }
    | undefined;
  if (!record) return null;
  if (!(await verifyPassword(password, record.password_hash))) return null;

  const token = newSessionToken();
  await withDb('mk_anon', async (client) => {
    await client.query(
      `INSERT INTO mk_operator_sessions (operator_id, token_hash, expires_at)
       VALUES ($1, $2, now() + ($3 || ' seconds')::interval)`,
      [record.id, hashSessionToken(token), String(SESSION_TTL_SECONDS)],
    );
  });

  return {
    token,
    operator: {
      id: record.id,
      email: record.email,
      display_name: record.display_name,
      role: record.role,
    },
  };
}

export async function getOperatorSession(token: string): Promise<Operator | null> {
  const tokenHash = hashSessionToken(token);
  const session = await queryOne<{ operator_id: string; expires_at: string }>(
    'mk_anon',
    'SELECT operator_id, expires_at FROM mk_operator_sessions WHERE token_hash = $1',
    [tokenHash],
    { sessionKey: tokenHash },
  );
  if (!session) return null;
  if (new Date(session.expires_at).getTime() <= Date.now()) return null;

  return queryOne<Operator>(
    'mk_staff',
    `SELECT id, email, display_name, role FROM mk_operator_members WHERE id = $1`,
    [session.operator_id],
    { userId: session.operator_id, appRole: 'mk_staff' },
  );
}

export async function operatorSignOut(token: string): Promise<void> {
  const tokenHash = hashSessionToken(token);
  await withDb(
    'mk_anon',
    async (client) => {
      await client.query('DELETE FROM mk_operator_sessions WHERE token_hash = $1', [tokenHash]);
    },
    { sessionKey: tokenHash },
  );
}
