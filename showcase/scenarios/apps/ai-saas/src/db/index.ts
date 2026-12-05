import { createDb } from '@sc/db-core';

/**
 * AI SaaS scenario database access.
 *
 * The application connects as `app_runtime`, which holds no privilege of its
 * own, and every statement runs inside a transaction after `SET LOCAL ROLE`
 * into one of the scoped roles below. Tenant scope is resolved from the
 * session's member id — never from a workspace id sent by the client.
 */

export const ROLES = ['saas_anon', 'saas_member', 'saas_admin', 'saas_owner', 'app_runtime'] as const;
export type Role = (typeof ROLES)[number];

export const DATABASE_NAME = 'sc_ai_saas';

export const CONNECTION_STRING =
  process.env.DATABASE_URL ??
  `postgresql://app_runtime:local_dev_only@127.0.0.1:55440/${DATABASE_NAME}`;

export const ADMIN_CONNECTION_STRING =
  process.env.MIGRATION_DATABASE_URL ??
  `postgresql://postgres:postgres@127.0.0.1:55440/${DATABASE_NAME}`;

export const db = createDb({
  connectionString: CONNECTION_STRING,
  allowedRoles: ROLES,
});

export const query = db.query;
export const queryOne = db.queryOne;
export const withDb = db.withDb;
