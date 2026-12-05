import { z } from 'zod';
import { query, queryOne, withDb } from '@/db';

/**
 * The payout ledger and the dispute flow.
 *
 * The balance a maker sees is *derived* from the ledger, never kept in a
 * counter: counters drift, ledgers do not. A dispute on one line refunds that
 * line and claws back only that maker's payout — the other maker on the same
 * order is untouched.
 */

export type LedgerEntry = {
  id: string;
  seller_id: string;
  order_item_id: string | null;
  kind: 'earned' | 'held' | 'released' | 'refunded' | 'adjusted';
  amount_cents: number;
  memo: string;
  created_at: string;
};

export type SellerBalance = {
  earned_cents: number;
  refunded_cents: number;
  adjusted_cents: number;
  available_cents: number;
};

export async function listLedgerEntries(sellerMemberId: string): Promise<LedgerEntry[]> {
  return query<LedgerEntry>(
    'mk_seller',
    `SELECT id, seller_id, order_item_id, kind, amount_cents, memo, created_at
     FROM mk_payout_ledger
     WHERE seller_id = app.current_seller_id() OR app.current_role_code() = 'mk_staff'
     ORDER BY created_at DESC`,
    [],
    { userId: sellerMemberId, appRole: 'mk_seller' },
  );
}

/**
 * The maker's balance, summed from the ledger.
 *
 * `available` is what the maker can be paid out. The commission the platform
 * took is not credited to the maker in the first place, so it never appears
 * here.
 */
export async function sellerBalance(sellerMemberId: string): Promise<SellerBalance> {
  const row = await queryOne<{
    earned: string;
    refunded: string;
    adjusted: string;
  }>(
    'mk_seller',
    `SELECT
       COALESCE(SUM(CASE WHEN kind = 'earned'   THEN amount_cents ELSE 0 END), 0)::text AS earned,
       COALESCE(SUM(CASE WHEN kind = 'refunded' THEN amount_cents ELSE 0 END), 0)::text AS refunded,
       COALESCE(SUM(CASE WHEN kind = 'adjusted' THEN amount_cents ELSE 0 END), 0)::text AS adjusted
     FROM mk_payout_ledger
     WHERE seller_id = app.current_seller_id() OR app.current_role_code() = 'mk_staff'`,
    [],
    { userId: sellerMemberId, appRole: 'mk_seller' },
  );

  const earned = Number(row?.earned ?? 0);
  const refunded = Number(row?.refunded ?? 0);
  const adjusted = Number(row?.adjusted ?? 0);

  return {
    earned_cents: earned,
    refunded_cents: refunded,
    adjusted_cents: adjusted,
    available_cents: earned + adjusted - refunded,
  };
}

export type SellerOrderLine = {
  id: string;
  order_id: string;
  listing_id: string;
  title_snapshot: string;
  unit_price_cents: number;
  quantity: number;
  commission_cents: number;
  shipping_cents: number;
  order_reference: string;
  order_status: string;
  created_at: string;
};

export async function listSellerOrderLines(sellerMemberId: string): Promise<SellerOrderLine[]> {
  // The query runs through a SECURITY DEFINER function because a seller must
  // not hold a privilege on mk_orders — an order row carries the buyer's
  // identity and the total across every maker. The function returns only the
  // seller's own lines, with the two order columns a seller legitimately needs.
  return query<SellerOrderLine>(
    'mk_seller',
    `SELECT id, order_id, listing_id, title_snapshot, unit_price_cents, quantity,
            commission_cents, shipping_cents, order_reference, order_status, created_at
     FROM app.seller_order_lines()`,
    [],
    { userId: sellerMemberId, appRole: 'mk_seller' },
  );
}

/* -- disputes ---------------------------------------------------------------- */

export const disputeSchema = z.object({
  orderItemId: z.string().uuid('That order line could not be found.'),
  reason: z.string().trim().min(10, 'Tell us what went wrong.').max(1000),
});

export async function openDispute(input: {
  buyerId: string;
  orderItemId: string;
  reason: string;
}): Promise<{ ok: true; id: string } | { ok: false; error: string; code: string }> {
  const parsed = disputeSchema.safeParse({
    orderItemId: input.orderItemId,
    reason: input.reason,
  });
  if (!parsed.success) {
    return { ok: false, code: 'invalid', error: 'Please check the highlighted fields.' };
  }

  const rows = await query<{ id: string }>(
    'mk_anon',
    `INSERT INTO mk_disputes (order_id, order_item_id, status, reason)
     SELECT o.id, oi.id, 'open', $2
     FROM mk_order_items oi
     JOIN mk_orders o ON o.id = oi.order_id
     WHERE oi.id = $1 AND o.buyer_id = $3
     RETURNING id`,
    [parsed.data.orderItemId, parsed.data.reason, input.buyerId],
    { userId: input.buyerId, appRole: 'mk_anon' },
  );

  if (rows.length === 0) {
    return { ok: false, code: 'not_found', error: 'That order line is not on your order.' };
  }
  return { ok: true, id: rows[0].id };
}

export type Dispute = {
  id: string;
  order_id: string;
  order_item_id: string;
  status: 'open' | 'resolved';
  reason: string;
  resolution_cents: number;
  created_at: string;
  order_reference?: string;
  title_snapshot?: string;
  seller_name?: string;
};

export async function listAllDisputes(): Promise<Dispute[]> {
  return query<Dispute>(
    'mk_staff',
    `SELECT d.id, d.order_id, d.order_item_id, d.status, d.reason, d.resolution_cents, d.created_at,
            o.reference AS order_reference, oi.title_snapshot, s.shop_name AS seller_name
     FROM mk_disputes d
     JOIN mk_orders o ON o.id = d.order_id
     JOIN mk_order_items oi ON oi.id = d.order_item_id
     JOIN mk_sellers s ON s.id = oi.seller_id
     ORDER BY d.created_at DESC`,
    [],
    { appRole: 'mk_staff' },
  );
}

/**
 * Resolve a dispute.
 *
 * The refund is applied to ONE order line. The clawback goes to that line's
 * maker and nobody else: a dispute on one line of a two-maker order must not
 * touch the other maker's payout.
 */
export async function resolveDispute(
  disputeId: string,
  resolutionCents: number,
): Promise<{ ok: true } | { ok: false; error: string }> {
  return withDb(
    'mk_staff',
    async (client) => {
      const dispute = await client.query<{
        id: string;
        order_item_id: string;
        status: string;
        seller_id: string;
        net_cents: string;
      }>(
        `SELECT d.id, d.order_item_id, d.status, oi.seller_id,
                (oi.unit_price_cents * oi.quantity - oi.commission_cents)::text AS net_cents
         FROM mk_disputes d
         JOIN mk_order_items oi ON oi.id = d.order_item_id
         WHERE d.id = $1`,
        [disputeId],
      );

      const row = dispute.rows[0];
      if (!row) return { ok: false as const, error: 'No such dispute.' };
      if (row.status === 'resolved') {
        return { ok: false as const, error: 'That dispute is already resolved.' };
      }

      const net = Number(row.net_cents);
      const refund = Math.max(0, Math.min(net, Math.floor(resolutionCents)));

      // The clawback: only this maker's ledger is touched.
      await client.query(
        `INSERT INTO mk_payout_ledger (seller_id, order_item_id, kind, amount_cents, memo)
         VALUES ($1, $2, 'refunded', $3, $4)`,
        [row.seller_id, row.order_item_id, -refund, 'Dispute resolved — payout clawed back'],
      );

      await client.query(
        `UPDATE mk_disputes SET status = 'resolved', resolution_cents = $2 WHERE id = $1`,
        [disputeId, refund],
      );

      return { ok: true as const };
    },
    { appRole: 'mk_staff' },
  );
}

/* -- buyer surface ----------------------------------------------------------- */

export type BuyerOrder = {
  id: string;
  reference: string;
  status: string;
  total_cents: number;
  shipping_cents: number;
  created_at: string;
};

export async function listBuyerOrders(buyerId: string): Promise<BuyerOrder[]> {
  return query<BuyerOrder>(
    'mk_anon',
    `SELECT id, reference, status, total_cents, shipping_cents, created_at
     FROM mk_orders WHERE buyer_id = $1 ORDER BY created_at DESC`,
    [buyerId],
    { userId: buyerId, appRole: 'mk_anon' },
  );
}

export async function listBuyerOrderLines(
  buyerId: string,
  orderId: string,
): Promise<(SellerOrderLine & { shop_name: string })[]> {
  return query(
    'mk_anon',
    `SELECT oi.id, oi.order_id, oi.listing_id, oi.title_snapshot, oi.unit_price_cents,
            oi.quantity, oi.commission_cents, oi.shipping_cents,
            o.reference AS order_reference, o.status AS order_status, o.created_at,
            s.shop_name
     FROM mk_order_items oi
     JOIN mk_orders o ON o.id = oi.order_id
     JOIN mk_sellers s ON s.id = oi.seller_id
     WHERE oi.order_id = $1 AND o.buyer_id = $2`,
    [orderId, buyerId],
    { userId: buyerId, appRole: 'mk_anon' },
  );
}
