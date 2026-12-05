import { createDb } from '@sc/db-core';

/**
 * Portfolio scenario database access.
 *
 * The application connects as `app_runtime`, which holds no privilege of its
 * own, and every statement runs inside a transaction after `SET LOCAL ROLE`
 * into one of the scoped roles below. Row level security is therefore the only
 * thing standing between the public site and a draft project or a private
 * enquiry.
 */

export const ROLES = ['pf_anon', 'pf_staff', 'pf_owner', 'app_runtime'] as const;
export type Role = (typeof ROLES)[number];

export const DATABASE_NAME = 'sc_portfolio';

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
