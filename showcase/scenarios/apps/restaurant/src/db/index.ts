import { createDb } from '@sc/db-core';

/**
 * Restaurant scenario database access.
 *
 * The application connects as `app_runtime`, which holds no privilege of its
 * own, and every statement runs inside a transaction after `SET LOCAL ROLE`
 * into one of the scoped roles below. Row level security is therefore the only
 * thing standing between the public site and the guest book.
 *
 * The role names are namespaced `rest_*` because PostgreSQL roles are
 * cluster-wide and the five scenario workspaces share one local cluster.
 */

export const ROLES = ['rest_anon', 'rest_staff', 'rest_owner', 'app_runtime'] as const;
export type Role = (typeof ROLES)[number];

export const DATABASE_NAME = 'sc_restaurant';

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
