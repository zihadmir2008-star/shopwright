#!/usr/bin/env node
/**
 * rls-gate.mjs — proves the row-level-security policies of the generated
 * commerce schema hold, against a real PostgreSQL server.
 *
 * The gate applies the migrations the scaffold generator emits, not a
 * hand-written copy, so it tests exactly what a user receives.
 *
 * It answers three questions:
 *
 *   1. Does every policy that permits a write state a WITH CHECK clause?
 *      PostgreSQL's own catalogue is the judge: `pg_policies.with_check` is
 *      NULL for a policy that states only a USING clause, so the catalogue
 *      distinguishes a policy that states both sides from one that does not.
 *   2. Is a forbidden write rejected, rather than merely hidden on read?
 *   3. Is an allowed write accepted?
 *
 * Usage:
 *   node scripts/rls-gate.mjs
 *
 * Needs a PostgreSQL server on SCENARIO_PGPORT (default 55440), reachable as
 * postgres/postgres. The only dependency is `pg`.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const { Client } = pg;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCENARIOS_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(SCENARIOS_ROOT, '..', '..');
const PORT = Number(process.env.SCENARIO_PGPORT ?? 55440);
const DB_NAME = 'rls_gate';
const SUPERUSER_URL = `postgresql://postgres:postgres@127.0.0.1:${PORT}/postgres`;

const USER_A = '11111111-1111-4111-8111-111111111111';
const USER_B = '22222222-2222-4222-8222-222222222222';
const CATEGORY_ID = '33333333-3333-4333-8333-333333333333';
const PRODUCT_ID = '44444444-4444-4444-8444-444444444444';

let passed = 0;
const failures = [];

function check(id, ok, message) {
  if (ok) {
    passed += 1;
    process.stdout.write(`PASS ${id} — ${message}\n`);
  } else {
    failures.push({ id, message });
    process.stdout.write(`FAIL ${id} — ${message}\n`);
  }
}

/** A refusal by the database, whether it names the policy or the privilege. */
function isRefusal(error) {
  if (!error) return false;
  if (error.code !== '42501') return false;
  return /row-level security policy|permission denied/i.test(String(error.message));
}

/**
 * Run `fn` as one of the scoped runtime roles.
 *
 * The session context is published before the role is assumed, because the
 * role has no privilege of its own and cannot set the configuration it is
 * judged by. Every call runs in its own transaction: a statement that the
 * policy rejects aborts the transaction, and an aborted transaction would
 * poison every statement after it.
 */
async function asRole(client, role, context, fn) {
  await client.query('BEGIN');
  try {
    await client.query(`SELECT set_config('request.jwt.claim.sub', $1, true)`, [
      context.subject ?? '',
    ]);
    await client.query(`SELECT set_config('app.cart_session_key', $1, true)`, [
      context.cartSessionKey ?? '',
    ]);
    await client.query(`SET LOCAL ROLE ${role}`);
    const value = await fn(client);
    await client.query('COMMIT');
    return { ok: true, value };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    return { ok: false, error };
  }
}

/** Generate the project the gate is going to judge. */
function generateProject() {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'shopwright-rls-gate-'));
  const result = spawnSync(
    process.execPath,
    [
      path.join(REPO_ROOT, 'shopwright', 'scripts', 'scaffold.mjs'),
      '--brief',
      path.join(REPO_ROOT, 'shopwright', 'templates', 'brief.example.json'),
      '--out',
      out,
    ],
    { encoding: 'utf8' },
  );
  if (result.status !== 0) {
    throw new Error(
      `the generator failed: ${(result.stderr || result.stdout || '').trim().slice(0, 400)}`,
    );
  }
  return out;
}

/** Apply the generated migrations to a brand-new database. */
async function applyMigrations(projectDir, policyOverride) {
  const admin = new Client({ connectionString: SUPERUSER_URL });
  await admin.connect();
  try {
    await admin.query(
      `select pg_terminate_backend(pid) from pg_stat_activity where datname = $1`,
      [DB_NAME],
    );
    await admin.query(`DROP DATABASE IF EXISTS "${DB_NAME}"`);
    await admin.query(`CREATE DATABASE "${DB_NAME}"`);
  } finally {
    await admin.end();
  }

  const client = new Client({
    connectionString: `postgresql://postgres:postgres@127.0.0.1:${PORT}/${DB_NAME}`,
  });
  await client.connect();
  try {
    const dir = path.join(projectDir, 'db', 'migrations');
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
      const sql =
        policyOverride && file === '0003_rls_policies.sql'
          ? fs.readFileSync(policyOverride, 'utf8')
          : fs.readFileSync(path.join(dir, file), 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK').catch(() => undefined);
        throw new Error(`${file} failed: ${error.message}`);
      }
    }
  } finally {
    await client.end();
  }
}

/** Rows the assertions read and write. They are written as the superuser. */
async function seed(client) {
  await client.query(
    `insert into public.profiles (id, email, full_name) values
       ($1, 'a@example.com', 'Shopper A'),
       ($2, 'b@example.com', 'Shopper B')`,
    [USER_A, USER_B],
  );
  await client.query(
    `insert into public.categories (id, name, slug) values ($1, 'All', 'all')`,
    [CATEGORY_ID],
  );
  await client.query(
    `insert into public.products (id, name, slug, price_minor, currency, category_id, published)
     values ($1, 'Test Product', 'test-product', 1000, 'USD', $2, true)`,
    [PRODUCT_ID, CATEGORY_ID],
  );
  await client.query(
    `insert into public.addresses (user_id, line1, city, postal_code, country_code)
     values ($1, '1 Example Street', 'Exampleton', '10000', 'US')`,
    [USER_B],
  );
  await client.query(
    `insert into public.orders (order_number, customer_id, email, total_minor, currency)
     values ('ORDER-B', $1, 'b@example.com', 1000, 'USD')`,
    [USER_B],
  );
  // Two anonymous carts, each bound to a different browser session.
  await client.query(
    `insert into public.carts (session_key, currency) values ('session-a', 'USD'), ('session-b', 'USD')`,
  );
}

async function main() {
  // `--policy-migration <file>` judges a policy migration other than the one
  // the generator emits. It exists so a reviewer can run the gate against the
  // pre-fix migration and watch it fail: a fix that was never shown to fail
  // is not a fix.
  const policyFlag = process.argv.indexOf('--policy-migration');
  const policyOverride =
    policyFlag !== -1 ? path.resolve(process.cwd(), process.argv[policyFlag + 1]) : null;

  const projectDir = generateProject();
  const client = new Client({
    connectionString: `postgresql://postgres:postgres@127.0.0.1:${PORT}/${DB_NAME}`,
  });

  try {
    await applyMigrations(projectDir, policyOverride);
    await client.connect();
    await seed(client);

    /* ---------------------------------------------------------------- */
    /* 1. The catalogue says every write policy states both sides.       */
    /* ---------------------------------------------------------------- */

    const policies = await client.query(
      `select tablename, policyname, cmd, with_check
         from pg_policies
        where schemaname = 'public'
        order by tablename, policyname`,
    );

    const writePolicies = policies.rows.filter((p) =>
      ['INSERT', 'UPDATE', 'ALL'].includes(p.cmd),
    );
    const missingCheck = writePolicies.filter((p) => !p.with_check);
    check(
      'rls:catalog-write-policies',
      writePolicies.length > 0,
      `PostgreSQL reports ${writePolicies.length} policies that permit a write.`,
    );
    check(
      'rls:catalog-with-check',
      missingCheck.length === 0,
      missingCheck.length === 0
        ? `every one of the ${writePolicies.length} write policies states a WITH CHECK clause.`
        : `these write policies state no WITH CHECK clause: ${missingCheck
            .map((p) => `${p.tablename}.${p.policyname} (${p.cmd})`)
            .join(', ')}`,
    );

    const total = policies.rows.length;
    check(
      'rls:catalog-policy-count',
      total >= 60,
      `PostgreSQL reports ${total} policies on the commerce schema.`,
    );

    /* ---------------------------------------------------------------- */
    /* 2. A read is narrowed to the caller.                              */
    /* ---------------------------------------------------------------- */

    const profiles = await asRole(client, 'authenticated', { subject: USER_A }, (c) =>
      c.query('select id from public.profiles order by id'),
    );
    check(
      'rls:read-own-profile',
      profiles.ok && profiles.value.rows.length === 1 && profiles.value.rows[0].id === USER_A,
      profiles.ok
        ? `a signed-in shopper reads ${profiles.value.rows.length} profile row(s), their own.`
        : `reading profiles failed: ${profiles.error.message}`,
    );

    const orders = await asRole(client, 'authenticated', { subject: USER_A }, (c) =>
      c.query('select id from public.orders'),
    );
    check(
      'rls:read-no-other-orders',
      orders.ok && orders.value.rows.length === 0,
      orders.ok
        ? "a signed-in shopper reads 0 of another shopper's orders."
        : `reading orders failed: ${orders.error.message}`,
    );

    const addresses = await asRole(client, 'authenticated', { subject: USER_A }, (c) =>
      c.query('select id from public.addresses'),
    );
    check(
      'rls:read-no-other-addresses',
      addresses.ok && addresses.value.rows.length === 0,
      addresses.ok
        ? "a signed-in shopper reads 0 of another shopper's addresses."
        : `reading addresses failed: ${addresses.error.message}`,
    );

    /* ---------------------------------------------------------------- */
    /* 3. A forbidden write is rejected, not merely hidden.              */
    /* ---------------------------------------------------------------- */

    const moveProfile = await asRole(client, 'authenticated', { subject: USER_A }, (c) =>
      c.query('update public.profiles set id = $2 where id = $1', [USER_A, USER_B]),
    );
    check(
      'rls:reject-update-foreign-profile',
      !moveProfile.ok && isRefusal(moveProfile.error),
      moveProfile.ok
        ? 'a shopper was allowed to move their profile row to another shopper id.'
        : `moving a profile row to another id was refused (${moveProfile.error.code}).`,
    );

    const insertForeignProfile = await asRole(client, 'authenticated', { subject: USER_A }, (c) =>
      c.query(
        `insert into public.profiles (id, email) values ($1, 'c@example.com')`,
        [USER_B],
      ),
    );
    check(
      'rls:reject-insert-foreign-profile',
      !insertForeignProfile.ok && isRefusal(insertForeignProfile.error),
      insertForeignProfile.ok
        ? 'a shopper was allowed to insert a profile row for another id.'
        : `inserting a profile row for another id was refused (${insertForeignProfile.error.code}).`,
    );

    const insertForeignReview = await asRole(client, 'authenticated', { subject: USER_A }, (c) =>
      c.query(
        `insert into public.reviews (product_id, author_id, rating, body)
         values ($1, $2, 5, 'Not mine')`,
        [PRODUCT_ID, USER_B],
      ),
    );
    check(
      'rls:reject-insert-foreign-review',
      !insertForeignReview.ok && isRefusal(insertForeignReview.error),
      insertForeignReview.ok
        ? 'a shopper was allowed to publish a review under another shopper id.'
        : `publishing a review under another id was refused (${insertForeignReview.error.code}).`,
    );

    const insertOrder = await asRole(client, 'authenticated', { subject: USER_A }, (c) =>
      c.query(
        `insert into public.orders (order_number, customer_id, email, total_minor, currency)
         values ('ORDER-HACK', $1, 'a@example.com', 1, 'USD')`,
        [USER_A],
      ),
    );
    check(
      'rls:reject-direct-order-insert',
      !insertOrder.ok && isRefusal(insertOrder.error),
      insertOrder.ok
        ? 'a shopper was allowed to insert an order row directly.'
        : `inserting an order row directly was refused (${insertOrder.error.code}).`,
    );

    // PostgreSQL refuses a forbidden INSERT with an error, but a forbidden
    // UPDATE is answered differently: the row is filtered out of the scan
    // before it is touched, so the statement succeeds and affects no rows.
    // The protection is the same either way — the shopper's write never
    // lands — so the assertion is on the row count, not on an exception.
    const publishProduct = await asRole(client, 'authenticated', { subject: USER_A }, (c) =>
      c.query('update public.products set published = false where id = $1', [PRODUCT_ID]),
    );
    const productAfter = await client.query(
      'select published from public.products where id = $1',
      [PRODUCT_ID],
    );
    check(
      'rls:reject-customer-publishing',
      publishProduct.ok && publishProduct.value.rowCount === 0,
      publishProduct.ok
        ? `a shopper's update to a staff-only product affected ${publishProduct.value.rowCount} rows.`
        : `a shopper unpublishing a product was refused: ${publishProduct.error.message}`,
    );
    check(
      'rls:product-still-published',
      productAfter.rows[0]?.published === true,
      `the product is still published after the shopper's attempt (published=${productAfter.rows[0]?.published}).`,
    );

    /* ---------------------------------------------------------------- */
    /* 4. An allowed write is accepted.                                  */
    /* ---------------------------------------------------------------- */

    const updateOwnProfile = await asRole(client, 'authenticated', { subject: USER_A }, (c) =>
      c.query('update public.profiles set full_name = $2 where id = $1', [
        USER_A,
        'Shopper A renamed',
      ]),
    );
    check(
      'rls:allow-update-own-profile',
      updateOwnProfile.ok && updateOwnProfile.value.rowCount === 1,
      updateOwnProfile.ok
        ? `a shopper updated their own profile (${updateOwnProfile.value.rowCount} row).`
        : `updating their own profile was refused: ${updateOwnProfile.error.message}`,
    );

    const insertOwnAddress = await asRole(client, 'authenticated', { subject: USER_A }, (c) =>
      c.query(
        `insert into public.addresses (user_id, line1, city, postal_code, country_code)
         values ($1, '2 Example Street', 'Exampleton', '10001', 'US')`,
        [USER_A],
      ),
    );
    check(
      'rls:allow-insert-own-address',
      insertOwnAddress.ok && insertOwnAddress.value.rowCount === 1,
      insertOwnAddress.ok
        ? 'a shopper inserted an address of their own.'
        : `inserting their own address was refused: ${insertOwnAddress.error.message}`,
    );

    const insertOwnReview = await asRole(client, 'authenticated', { subject: USER_A }, (c) =>
      c.query(
        `insert into public.reviews (product_id, author_id, rating, body)
         values ($1, $2, 5, 'Mine')`,
        [PRODUCT_ID, USER_A],
      ),
    );
    check(
      'rls:allow-insert-own-review',
      insertOwnReview.ok && insertOwnReview.value.rowCount === 1,
      insertOwnReview.ok
        ? 'a shopper published a review under their own id.'
        : `publishing their own review was refused: ${insertOwnReview.error.message}`,
    );

    const staffPublish = await asRole(client, 'staff', {}, (c) =>
      c.query('update public.products set published = false where id = $1', [PRODUCT_ID]),
    );
    check(
      'rls:allow-staff-update',
      staffPublish.ok && staffPublish.value.rowCount === 1,
      staffPublish.ok
        ? 'staff updated a product row.'
        : `a staff update was refused: ${staffPublish.error.message}`,
    );

    /* ---------------------------------------------------------------- */
    /* 5. One browser session cannot touch another one's cart.           */
    /* ---------------------------------------------------------------- */

    const guestRead = await asRole(
      client,
      'authenticated',
      { subject: USER_A, cartSessionKey: 'session-a' },
      (c) => c.query('select session_key from public.carts order by session_key'),
    );
    check(
      'rls:guest-cart-isolation',
      guestRead.ok && guestRead.value.rows.length === 1 && guestRead.value.rows[0].session_key === 'session-a',
      guestRead.ok
        ? `a browser session reads ${guestRead.value.rows.length} anonymous cart(s), its own.`
        : `reading carts failed: ${guestRead.error.message}`,
    );

    const guestWriteOther = await asRole(
      client,
      'authenticated',
      { subject: USER_A, cartSessionKey: 'session-a' },
      (c) => c.query(`insert into public.carts (session_key, currency) values ('session-b', 'USD')`),
    );
    check(
      'rls:reject-guest-writing-another-cart',
      !guestWriteOther.ok && isRefusal(guestWriteOther.error),
      guestWriteOther.ok
        ? 'a browser session was allowed to insert a cart belonging to another session.'
        : `a browser session writing another session's cart was refused (${guestWriteOther.error.code}).`,
    );

    const guestWriteOwn = await asRole(
      client,
      'authenticated',
      { subject: USER_A, cartSessionKey: 'session-a' },
      (c) => c.query(`update public.carts set currency = 'EUR' where session_key = 'session-a'`),
    );
    check(
      'rls:allow-guest-writing-own-cart',
      guestWriteOwn.ok && guestWriteOwn.value.rowCount === 1,
      guestWriteOwn.ok
        ? 'a browser session updated its own cart.'
        : `a browser session updating its own cart was refused: ${guestWriteOwn.error.message}`,
    );

    /* ---------------------------------------------------------------- */
    /* 6. The committed reference store carries the same policies.       */
    /* ---------------------------------------------------------------- */

    const generated = fs.readFileSync(
      path.join(projectDir, 'db', 'migrations', '0003_rls_policies.sql'),
      'utf8',
    );
    const referencePath = path.join(
      REPO_ROOT,
      'showcase',
      'reference-store',
      'db',
      'migrations',
      '0003_rls_policies.sql',
    );
    const reference = fs.existsSync(referencePath) ? fs.readFileSync(referencePath, 'utf8') : '';
    check(
      'rls:reference-store-matches',
      reference === generated,
      reference === generated
        ? 'the committed reference store carries the same policy migration as the generator.'
        : 'the committed reference store policy migration differs from the generator output.',
    );
  } finally {
    await client.end().catch(() => undefined);
    fs.rmSync(projectDir, { recursive: true, force: true });
  }

  process.stdout.write(`\n${passed} passed  ${failures.length} failure(s)\n`);
  if (failures.length) {
    for (const failure of failures) process.stdout.write(`  FAIL ${failure.id}: ${failure.message}\n`);
    process.exit(1);
  }
  process.stdout.write('The row-level-security policies hold against a real PostgreSQL server.\n');
}

main().catch((error) => {
  process.stderr.write(`rls-gate failed: ${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});
