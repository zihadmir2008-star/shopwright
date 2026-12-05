import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { withAdmin } from '@sc/db-core/migrate';
import { ADMIN_CONNECTION_STRING, query, queryOne } from '@/db';
import { runMigrations } from '@/db/migrate';
import { seed } from '@/db/seed';
import { buyerSignIn, sellerSignIn } from '@/lib/auth';
import { addToCart, getCart, placeOrder, SHIPPING_PER_MAKER_CENTS } from '@/lib/commerce';
import { listLedgerEntries, openDispute, resolveDispute, sellerBalance } from '@/lib/ledger';

/**
 * Scenario D acceptance tests — Archetype 8 (Marketplaces).
 *
 * A marketplace is not a shop with extra sellers: one order spans several
 * makers, the commission is snapshotted onto the line, the maker's balance is
 * derived from a ledger, and a dispute on one line touches only that maker.
 */

beforeAll(async () => {
  await runMigrations();
  await seed();
});

afterAll(async () => {
  await query('mk_anon', 'select 1');
});

const GUEST = 'acceptance-guest-cart-key';

describe('archetype fit — a marketplace models sellers, not just products', () => {
  it('has sellers, commissions, a ledger and disputes', async () => {
    const rows = await withAdmin(ADMIN_CONNECTION_STRING, async (client) => {
      const result = await client.query<{ table_name: string }>(
        `SELECT table_name FROM information_schema.tables
         WHERE table_schema = 'public' AND table_name LIKE 'mk_%'`,
      );
      return result.rows;
    });

    const names = rows.map((row) => row.table_name);
    for (const table of [
      'mk_sellers',
      'mk_seller_members',
      'mk_listings',
      'mk_inventory',
      'mk_carts',
      'mk_cart_items',
      'mk_orders',
      'mk_order_items',
      'mk_payments',
      'mk_payment_allocations',
      'mk_payout_ledger',
      'mk_disputes',
    ]) {
      expect(names).toContain(table);
    }
  });
});

describe('one order can span several makers', () => {
  it('groups the basket by maker and charges shipping per maker', async () => {
    const alder = await queryOne<{ id: string }>(
      'mk_anon',
      "SELECT id FROM mk_listings WHERE slug = 'ash-spoon-set'",
    );
    const bramble = await queryOne<{ id: string }>(
      'mk_anon',
      "SELECT id FROM mk_listings WHERE slug = 'hedge-cloth-napkins'",
    );

    await addToCart({ context: { sessionKey: GUEST }, listingId: alder!.id, quantity: 1 });
    await addToCart({ context: { sessionKey: GUEST }, listingId: bramble!.id, quantity: 1 });

    const cart = await getCart({ sessionKey: GUEST });

    expect(cart.groups.length).toBe(2);
    expect(cart.shipping_cents).toBe(2 * SHIPPING_PER_MAKER_CENTS);
    expect(cart.total_cents).toBe(cart.subtotal_cents + cart.shipping_cents);

    const makerIds = cart.groups.map((group) => group.seller_id);
    expect(new Set(makerIds).size).toBe(2);
  });

  it('splits the order into one line per maker with the commission snapshotted', async () => {
    const buyer = await buyerSignIn('buyer@test.test', 'DevBuyer!2026');
    expect(buyer).not.toBeNull();

    const result = await placeOrder({
      buyerId: buyer!.buyer.id,
      sessionKey: GUEST,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.sellers).toBe(2);

    const items = await query<{
      id: string;
      seller_id: string;
      commission_cents: number;
      unit_price_cents: number;
      quantity: number;
      shipping_cents: number;
    }>(
      'mk_staff',
      `SELECT id, seller_id, commission_cents, unit_price_cents, quantity, shipping_cents
       FROM mk_order_items WHERE order_id = $1`,
      [result.orderId],
      { appRole: 'mk_staff' },
    );

    expect(items.length).toBe(2);
    expect(new Set(items.map((item) => item.seller_id)).size).toBe(2);

    for (const item of items) {
      const lineTotal = item.unit_price_cents * item.quantity;
      // 12% of the line, rounded to the penny.
      expect(item.commission_cents).toBe(Math.round((lineTotal * 1200) / 10_000));
      expect(item.shipping_cents).toBe(SHIPPING_PER_MAKER_CENTS);
    }
  });

  it('allocates the single buyer payment across the lines', async () => {
    const order = await queryOne<{ id: string }>(
      'mk_staff',
      "SELECT id FROM mk_orders WHERE reference = 'MK-SEED01'",
      [],
      { appRole: 'mk_staff' },
    );

    const allocations = await query<{ amount_cents: number }>(
      'mk_staff',
      `SELECT a.amount_cents FROM mk_payment_allocations a
       JOIN mk_order_items oi ON oi.id = a.order_item_id
       WHERE oi.order_id = $1`,
      [order!.id],
      { appRole: 'mk_staff' },
    );

    expect(allocations.length).toBe(2);

    const orderRow = await queryOne<{ total_cents: number }>(
      'mk_staff',
      'SELECT total_cents FROM mk_orders WHERE id = $1',
      [order!.id],
      { appRole: 'mk_staff' },
    );

    const allocated = allocations.reduce((sum, row) => sum + row.amount_cents, 0);
    expect(allocated).toBe(orderRow!.total_cents);
  });
});

describe('the commission snapshot does not rewrite history', () => {
  it('keeps the original commission after the rate changes', async () => {
    const item = await queryOne<{ id: string; commission_cents: number; seller_id: string }>(
      'mk_staff',
      `SELECT id, commission_cents, seller_id FROM mk_order_items ORDER BY id LIMIT 1`,
      [],
      { appRole: 'mk_staff' },
    );
    const before = item!.commission_cents;

    await withAdmin(ADMIN_CONNECTION_STRING, async (client) => {
      await client.query('UPDATE mk_sellers SET commission_bps = 3000 WHERE id = $1', [
        item!.seller_id,
      ]);
    });

    const after = await queryOne<{ commission_cents: number }>(
      'mk_staff',
      'SELECT commission_cents FROM mk_order_items WHERE id = $1',
      [item!.id],
      { appRole: 'mk_staff' },
    );

    expect(after!.commission_cents).toBe(before);
  });
});

describe('the maker balance is derived from the ledger', () => {
  it('equals the sum of the ledger entries', async () => {
    const seller = await sellerSignIn('maker@aldercraft.test', 'DevSeller!2026');
    expect(seller).not.toBeNull();

    const balance = await sellerBalance(seller!.member.id);
    const entries = await listLedgerEntries(seller!.member.id);

    const sum = entries.reduce((total, entry) => total + entry.amount_cents, 0);
    expect(balance.available_cents).toBe(sum);
  });

  it('does not let one maker read another maker’s ledger', async () => {
    const alder = await sellerSignIn('maker@aldercraft.test', 'DevSeller!2026');
    const bramble = await sellerSignIn('maker2@bramble.test', 'DevSeller!2026');
    expect(alder).not.toBeNull();
    expect(bramble).not.toBeNull();
    expect(alder!.member.seller_id).not.toBe(bramble!.member.seller_id);

    const alderEntries = await listLedgerEntries(alder!.member.id);
    const brambleEntries = await listLedgerEntries(bramble!.member.id);

    for (const entry of alderEntries) expect(entry.seller_id).toBe(alder!.member.seller_id);
    for (const entry of brambleEntries) expect(entry.seller_id).toBe(bramble!.member.seller_id);
  });
});

describe('a dispute on one line leaves the other maker alone', () => {
  it('refunds that line and claws back only that maker’s payout', async () => {
    const dispute = await queryOne<{ id: string; order_item_id: string }>(
      'mk_staff',
      "SELECT id, order_item_id FROM mk_disputes WHERE status = 'open' LIMIT 1",
      [],
      { appRole: 'mk_staff' },
    );
    expect(dispute).not.toBeNull();

    const line = await queryOne<{ seller_id: string; net_cents: string }>(
      'mk_staff',
      `SELECT seller_id, (unit_price_cents * quantity - commission_cents)::text AS net_cents
       FROM mk_order_items WHERE id = $1`,
      [dispute!.order_item_id],
      { appRole: 'mk_staff' },
    );

    const otherLine = await queryOne<{ seller_id: string }>(
      'mk_staff',
      `SELECT seller_id FROM mk_order_items
       WHERE order_id = (SELECT order_id FROM mk_order_items WHERE id = $1)
         AND id <> $1`,
      [dispute!.order_item_id],
      { appRole: 'mk_staff' },
    );
    expect(otherLine!.seller_id).not.toBe(line!.seller_id);

    const beforeOther = await queryOne<{ total: string }>(
      'mk_staff',
      'SELECT COALESCE(SUM(amount_cents), 0)::text AS total FROM mk_payout_ledger WHERE seller_id = $1',
      [otherLine!.seller_id],
      { appRole: 'mk_staff' },
    );

    const resolved = await resolveDispute(dispute!.id, Number(line!.net_cents));
    expect(resolved.ok).toBe(true);

    const afterOther = await queryOne<{ total: string }>(
      'mk_staff',
      'SELECT COALESCE(SUM(amount_cents), 0)::text AS total FROM mk_payout_ledger WHERE seller_id = $1',
      [otherLine!.seller_id],
      { appRole: 'mk_staff' },
    );

    expect(afterOther!.total).toBe(beforeOther!.total);

    const clawback = await queryOne<{ amount_cents: number }>(
      'mk_staff',
      `SELECT amount_cents FROM mk_payout_ledger
       WHERE order_item_id = $1 AND kind = 'refunded'`,
      [dispute!.order_item_id],
      { appRole: 'mk_staff' },
    );
    expect(clawback!.amount_cents).toBe(-Number(line!.net_cents));
  });

  it('lets a buyer open a dispute on their own order line', async () => {
    const buyer = await buyerSignIn('buyer@test.test', 'DevBuyer!2026');
    const line = await queryOne<{ id: string }>(
      'mk_staff',
      `SELECT oi.id FROM mk_order_items oi
       JOIN mk_orders o ON o.id = oi.order_id
       WHERE o.buyer_id = $1 LIMIT 1`,
      [buyer!.buyer.id],
      { appRole: 'mk_staff' },
    );

    const result = await openDispute({
      buyerId: buyer!.buyer.id,
      orderItemId: line!.id,
      reason: 'The second one arrived with a chip on the rim.',
    });
    expect(result.ok).toBe(true);
  });
});

describe('accounts', () => {
  it('rejects a wrong maker password', async () => {
    expect(await sellerSignIn('maker@aldercraft.test', 'wrong')).toBeNull();
  });

  it('rejects a wrong buyer password', async () => {
    expect(await buyerSignIn('buyer@test.test', 'wrong')).toBeNull();
  });
});
