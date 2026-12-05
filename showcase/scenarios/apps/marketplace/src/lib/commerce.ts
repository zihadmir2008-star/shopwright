import { publicReference } from '@sc/app-core/session';
import { z } from 'zod';
import { query, queryOne, withDb } from '@/db';

/**
 * The buyer's side of the marketplace: the basket and the split order.
 *
 * Three rules make this different from a single-seller shop:
 *   1. The basket is grouped by maker, because each maker ships separately.
 *   2. One order can contain items from several makers, so it is split into
 *      one order item per maker.
 *   3. The commission is snapshotted onto the order line at purchase time, so
 *      changing the rate later never rewrites history.
 *
 * Every total here is computed on the server. A total sent by the browser is
 * ignored.
 */

export const SHIPPING_PER_MAKER_CENTS = 450;

export type CartLine = {
  listing_id: string;
  slug: string;
  title: string;
  price_cents: number;
  quantity: number;
  seed: string;
  seller_id: string;
  shop_name: string;
  maker_slug: string;
  accent: string;
  available: number;
};

export type MakerGroup = {
  seller_id: string;
  shop_name: string;
  maker_slug: string;
  accent: string;
  lines: CartLine[];
  subtotal_cents: number;
  shipping_cents: number;
};

export type CartView = {
  cart_id: string | null;
  groups: MakerGroup[];
  subtotal_cents: number;
  shipping_cents: number;
  total_cents: number;
};

export type CartContext = {
  sessionKey?: string | null;
  userId?: string | null;
};

const CART_ITEM_SQL = `
  SELECT ci.listing_id, l.slug, l.title, l.price_cents, ci.quantity, l.seed,
         l.seller_id, s.shop_name, s.slug AS maker_slug, s.accent,
         (i.on_hand - i.reserved) AS available
  FROM mk_cart_items ci
  JOIN mk_listings l ON l.id = ci.listing_id
  JOIN mk_sellers s ON s.id = l.seller_id
  JOIN mk_inventory i ON i.listing_id = l.id`;

/**
 * The basket.
 *
 * A guest basket is identified by the session key the request publishes; a
 * signed-in basket by the buyer id. Neither can read the other's basket, and
 * the totals are rebuilt from the database every time.
 */
export async function getCart(context: CartContext): Promise<CartView> {
  const cart = await findCart(context);
  if (!cart) {
    return {
      cart_id: null,
      groups: [],
      subtotal_cents: 0,
      shipping_cents: 0,
      total_cents: 0,
    };
  }

  const rows = await query<CartLine>(
    'mk_anon',
    `${CART_ITEM_SQL} WHERE ci.cart_id = $1 ORDER BY s.shop_name ASC, l.title ASC`,
    [cart.id],
    context,
  );

  return summarise(rows);
}

function summarise(rows: CartLine[]): CartView {
  const bySeller = new Map<string, MakerGroup>();

  for (const line of rows) {
    let group = bySeller.get(line.seller_id);
    if (!group) {
      group = {
        seller_id: line.seller_id,
        shop_name: line.shop_name,
        maker_slug: line.maker_slug,
        accent: line.accent,
        lines: [],
        subtotal_cents: 0,
        shipping_cents: SHIPPING_PER_MAKER_CENTS,
      };
      bySeller.set(line.seller_id, group);
    }
    group.lines.push(line);
    group.subtotal_cents += line.price_cents * line.quantity;
  }

  const groups = [...bySeller.values()];
  const subtotal = groups.reduce((sum, group) => sum + group.subtotal_cents, 0);
  const shipping = groups.reduce((sum, group) => sum + group.shipping_cents, 0);

  return {
    cart_id: null,
    groups,
    subtotal_cents: subtotal,
    shipping_cents: shipping,
    total_cents: subtotal + shipping,
  };
}

async function findCart(context: CartContext): Promise<{ id: string } | null> {
  if (context.userId) {
    const owned = await queryOne<{ id: string }>(
      'mk_anon',
      'SELECT id FROM mk_carts WHERE buyer_id = $1 ORDER BY created_at DESC LIMIT 1',
      [context.userId],
      context,
    );
    if (owned) return owned;
  }
  if (!context.sessionKey) return null;
  return queryOne<{ id: string }>(
    'mk_anon',
    'SELECT id FROM mk_carts WHERE session_key = $1 ORDER BY created_at DESC LIMIT 1',
    [context.sessionKey],
    context,
  );
}

async function ensureCart(context: CartContext): Promise<string> {
  const existing = await findCart(context);
  if (existing) return existing.id;

  const rows = await query<{ id: string }>(
    'mk_anon',
    `INSERT INTO mk_carts (buyer_id, session_key) VALUES ($1, $2) RETURNING id`,
    [context.userId ?? null, context.sessionKey ?? null],
    context,
  );
  return rows[0].id;
}

export async function addToCart(input: {
  context: CartContext;
  listingId: string;
  quantity: number;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const quantity = Math.max(1, Math.min(20, Math.floor(input.quantity || 1)));

  const listing = await queryOne<{ id: string; status: string }>(
    'mk_anon',
    'SELECT id, status FROM mk_listings WHERE id = $1',
    [input.listingId],
    input.context,
  );
  if (!listing || listing.status !== 'published') {
    return { ok: false, error: 'That listing is not available.' };
  }

  const cartId = await ensureCart(input.context);

  const rows = await query<{ id: string }>(
    'mk_anon',
    `INSERT INTO mk_cart_items (cart_id, listing_id, quantity) VALUES ($1, $2, $3)
     ON CONFLICT (cart_id, listing_id)
     DO UPDATE SET quantity = mk_cart_items.quantity + EXCLUDED.quantity
     RETURNING id`,
    [cartId, input.listingId, quantity],
    input.context,
  );

  return rows.length > 0 ? { ok: true } : { ok: false, error: 'Could not add that to your basket.' };
}

export async function setCartQuantity(input: {
  context: CartContext;
  listingId: string;
  quantity: number;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const cart = await findCart(input.context);
  if (!cart) return { ok: false, error: 'Your basket is empty.' };

  if (input.quantity <= 0) {
    await query(
      'mk_anon',
      'DELETE FROM mk_cart_items WHERE cart_id = $1 AND listing_id = $2',
      [cart.id, input.listingId],
      input.context,
    );
    return { ok: true };
  }

  const quantity = Math.min(20, Math.floor(input.quantity));
  await query(
    'mk_anon',
    'UPDATE mk_cart_items SET quantity = $3 WHERE cart_id = $1 AND listing_id = $2',
    [cart.id, input.listingId, quantity],
    input.context,
  );
  return { ok: true };
}

export async function clearCart(context: CartContext): Promise<void> {
  const cart = await findCart(context);
  if (!cart) return;
  await query('mk_anon', 'DELETE FROM mk_cart_items WHERE cart_id = $1', [cart.id], context);
}

/* -- checkout ---------------------------------------------------------------- */

export const checkoutSchema = z.object({
  buyerId: z.string().uuid(),
  sessionKey: z.string().min(8).optional(),
});

export type CheckoutResult =
  | { ok: true; orderId: string; reference: string; totalCents: number; sellers: number }
  | { ok: false; error: string; code: 'empty' | 'stock' | 'validation_failed' };

/**
 * Place the order.
 *
 * One order, many makers. The order is split into one line per listing, each
 * line carries the maker, the price paid and the commission at purchase time.
 * The buyer pays once; the payment is allocated across the lines; the ledger
 * records what each maker has earned.
 */
export async function placeOrder(input: {
  buyerId: string;
  sessionKey?: string;
}): Promise<CheckoutResult> {
  const context: CartContext = { userId: input.buyerId, sessionKey: input.sessionKey ?? null };

  return withDb(
    'mk_anon',
    async (client) => {
      const cartRows = await client.query<{ id: string }>(
        `SELECT id FROM mk_carts
         WHERE buyer_id = $1 OR session_key = $2
         ORDER BY created_at DESC LIMIT 1`,
        [input.buyerId, input.sessionKey ?? null],
      );
      const cart = cartRows.rows[0];
      if (!cart) return { ok: false as const, code: 'empty' as const, error: 'Your basket is empty.' };

      const lines = await client.query<{
        listing_id: string;
        title: string;
        price_cents: number;
        quantity: number;
        seller_id: string;
        commission_bps: number;
        available: number;
      }>(
        `SELECT ci.listing_id, l.title, l.price_cents, ci.quantity, l.seller_id,
                s.commission_bps, (i.on_hand - i.reserved) AS available
         FROM mk_cart_items ci
         JOIN mk_listings l ON l.id = ci.listing_id
         JOIN mk_sellers s ON s.id = l.seller_id
         JOIN mk_inventory i ON i.listing_id = l.id
         WHERE ci.cart_id = $1`,
        [cart.id],
      );

      if (lines.rows.length === 0) {
        return { ok: false as const, code: 'empty' as const, error: 'Your basket is empty.' };
      }

      for (const line of lines.rows) {
        if (line.available < line.quantity) {
          return {
            ok: false as const,
            code: 'stock' as const,
            error: `"${line.title}" no longer has enough stock for that quantity.`,
          };
        }
      }

      const bySeller = new Set(lines.rows.map((line) => line.seller_id));
      const shippingTotal = bySeller.size * SHIPPING_PER_MAKER_CENTS;
      const subtotal = lines.rows.reduce(
        (sum, line) => sum + line.price_cents * line.quantity,
        0,
      );
      const total = subtotal + shippingTotal;

      const reference = publicReference('MK');
      const orderRows = await client.query<{ id: string }>(
        `INSERT INTO mk_orders (reference, buyer_id, status, total_cents, shipping_cents)
         VALUES ($1, $2, 'paid', $3, $4)
         RETURNING id`,
        [reference, input.buyerId, total, shippingTotal],
      );
      const orderId = orderRows.rows[0].id;

      const paymentRows = await client.query<{ id: string }>(
        `INSERT INTO mk_payments (order_id, amount_cents, status, reference)
         VALUES ($1, $2, 'test_succeeded', $3)
         RETURNING id`,
        [orderId, total, `${reference}-PAY`],
      );
      const paymentId = paymentRows.rows[0].id;

      for (const line of lines.rows) {
        const lineTotal = line.price_cents * line.quantity;
        const commission = Math.round((lineTotal * line.commission_bps) / 10_000);
        const net = lineTotal - commission;

        const itemRows = await client.query<{ id: string }>(
          `INSERT INTO mk_order_items
             (order_id, listing_id, seller_id, title_snapshot, unit_price_cents, quantity,
              commission_cents, shipping_cents)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
           RETURNING id`,
          [
            orderId,
            line.listing_id,
            line.seller_id,
            line.title,
            line.price_cents,
            line.quantity,
            commission,
            SHIPPING_PER_MAKER_CENTS,
          ],
        );
        const orderItemId = itemRows.rows[0].id;

        // The buyer paid once; the payment is allocated across the lines.
        await client.query(
          `INSERT INTO mk_payment_allocations (payment_id, order_item_id, amount_cents)
           VALUES ($1, $2, $3)`,
          [paymentId, orderItemId, lineTotal + SHIPPING_PER_MAKER_CENTS],
        );

        // The seller's share is what the ledger records. The commission stays
        // with the platform, so it is not credited to the seller.
        await client.query(
          `INSERT INTO mk_payout_ledger (seller_id, order_item_id, kind, amount_cents, memo)
           VALUES ($1, $2, 'earned', $3, $4)`,
          [line.seller_id, orderItemId, net, `Sale of ${line.title}`],
        );

        // The platform reserves the stock, not the buyer. The function takes a
        // row lock and returns -1 when there is not enough left.
        const reserved = await client.query<{ remaining: number }>(
          'SELECT app.reserve_stock($1, $2) AS remaining',
          [line.listing_id, line.quantity],
        );
        if (reserved.rows[0].remaining < 0) {
          return {
            ok: false as const,
            code: 'stock' as const,
            error: `"${line.title}" no longer has enough stock for that quantity.`,
          };
        }
      }

      await client.query('DELETE FROM mk_cart_items WHERE cart_id = $1', [cart.id]);

      return {
        ok: true as const,
        orderId,
        reference,
        totalCents: total,
        sellers: bySeller.size,
      };
    },
    context,
  );
}

