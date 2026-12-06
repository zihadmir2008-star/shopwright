import { describe, it, expect } from 'vitest';

import { createDb } from '../src/index';

/**
 * The role guard.
 *
 * `createDb` is given the set of Postgres roles one application owns. Postgres
 * roles are cluster-wide, and five workspaces share one cluster, so the layer
 * that sets the role has to refuse to set a role that belongs to another
 * application. If it did not, an application could `SET ROLE` into a foreign
 * role and read rows the row-level-security policies were written to hide.
 *
 * The guard is checked before the pool is used, so these assertions need no
 * database.
 */

function makeDb() {
  return createDb({
    connectionString: 'postgresql://app_runtime:local_dev_only@127.0.0.1:55440/never_connected',
    allowedRoles: ['saas_anon', 'saas_customer'],
  });
}

describe('the role guard', () => {
  it('refuses to assume a role the application does not own', async () => {
    const db = makeDb();
    try {
      await expect(
        db.withDb('restaurant_anon', async () => undefined),
      ).rejects.toThrow(/Refusing to SET ROLE to a role this app does not own/);
    } finally {
      await db.pool.end();
    }
  });

  it('refuses an unknown role as well', async () => {
    const db = makeDb();
    try {
      await expect(db.withDb('superuser', async () => undefined)).rejects.toThrow(
        /Refusing to SET ROLE/,
      );
    } finally {
      await db.pool.end();
    }
  });

  it('accepts a role the application owns, and reaches the database', async () => {
    const db = makeDb();
    try {
      // The connection itself cannot succeed without a database, but the point
      // is that the guard let it through: the failure is a connection error,
      // not a refusal.
      await expect(
        db.withDb('saas_anon', async () => undefined),
      ).rejects.not.toThrow(/Refusing to SET ROLE/);
    } finally {
      await db.pool.end();
    }
  });
});
