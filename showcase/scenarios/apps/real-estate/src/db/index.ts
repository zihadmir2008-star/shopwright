import { createDb } from '@sc/db-core';

/**
 * Real estate scenario database access.
 *
 * The application connects as `app_runtime` and every statement runs inside a
 * transaction after `SET LOCAL ROLE`, so row level security — not the
 * interface — decides which listings and which leads a caller may read.
 */

export const ROLES = ['re_anon', 're_agent', 're_staff', 're_owner', 'app_runtime'] as const;
export type Role = (typeof ROLES)[number];

export const DATABASE_NAME = 'sc_real_estate';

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
