import 'server-only';
import { cookies } from 'next/headers';
import { randomBytes } from 'node:crypto';
import { query, queryOne, withDb, type DbContext, type DbRole } from '@/db/client';
import { computeTotals, type Totals } from './money';
import { getSession, type Session } from './auth';

export const CART_COOKIE = 'cairn_cart';

export type CartLine = {
  id: string;
  variantId: string;
  productId: string;
  productSlug: string;
  productName: string;
  colorName: string;
  colorHex: string;
  sizeLabel: string;
  unitPrice: number;
  compareAt: number | null;
  quantity: number;
  lineTotal: number;
  imageUrl: string;
  available: number;
  maxQuantity: number;
};

export type AppliedCoupon = {
  code: string;
  description: string;
  discountType: 'percentage' | 'fixed_amount' | 'free_shipping';
  discountValue: number;
  minSubtotal: number;
};

export type Cart = {
  id: string | null;
  lines: CartLine[];
  totals: Totals;
  coupon: AppliedCoupon | null;
  freeShipping: boolean;
  itemCount: number;
};

type CartScope = { role: DbRole; ctx: DbContext; sessionKey: string };

/**
 * Validate a coupon code against a subtotal.
 *
 * Exported so the checkout path can recompute the discount from the database
 * rather than trusting anything the browser sent.
 */
export async function evaluateCoupon(
  code: string | null,
  subtotal: number,
): Promise<{ coupon: AppliedCoupon | null; discount: number; freeShipping: boolean }> {
  const scope: CartScope = { role: 'app_anon', ctx: {}, sessionKey: '' };
  return readCoupon(scope, code, subtotal);
}

/**
 * Resolve the cart scope for this request.
 *
 * A signed-in shopper gets a cart bound to their user id. A guest gets a cart
 * bound to a random session key held in an httpOnly cookie.
 *
 * The guest cookie is only ever *created* when `create` is true — that path
 * runs inside a Server Action, where Next.js permits cookie writes. During
 * rendering we only read, so a page view never tries to set a cookie.
 */
export async function cartScope(
  session: Session | null,
  create = false,
): Promise<CartScope> {
  if (session) {
    return {
      role: 'app_customer',
      ctx: { userId: session.userId, appRole: 'customer' },
      sessionKey: '',
    };
  }

  const store = await cookies();
  let key = store.get(CART_COOKIE)?.value ?? '';

  if (!key && create) {
    key = randomBytes(18).toString('base64url');
    store.set(CART_COOKIE, key, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });
  }

  return {
    role: 'app_guest',
    ctx: { cartSessionKey: key || undefined, appRole: 'guest' },
    sessionKey: key,
  };
}

export async function ensureCart(scope: CartScope, create = true): Promise<string | null> {
  if (scope.role === 'app_customer') {
    const existing = await queryOne<{ id: string }>(
      'app_customer',
      'SELECT id FROM carts WHERE user_id = $1',
      [scope.ctx.userId],
      scope.ctx,
    );
    if (existing) return existing.id;
    if (!create) return null;

    const created = await queryOne<{ id: string }>(
      'app_customer',
      'INSERT INTO carts (user_id, session_key) VALUES ($1, $2) RETURNING id',
      [scope.ctx.userId, `user:${scope.ctx.userId}`],
      scope.ctx,
    );
    return created?.id ?? null;
  }

  // A guest with no cart cookie has no cart yet — one is created the first
  // time they add something, inside a Server Action.
  if (!scope.sessionKey) return null;

  const existing = await queryOne<{ id: string }>(
    'app_guest',
    'SELECT id FROM carts WHERE session_key = $1',
    [scope.sessionKey],
    scope.ctx,
  );
  if (existing) return existing.id;
  if (!create) return null;

  const created = await queryOne<{ id: string }>(
    'app_guest',
    'INSERT INTO carts (session_key) VALUES ($1) RETURNING id',
    [scope.sessionKey],
    scope.ctx,
  );
  return created?.id ?? null;
}

async function readCoupon(
  scope: CartScope,
  code: string | null,
  subtotal: number,
): Promise<{ coupon: AppliedCoupon | null; discount: number; freeShipping: boolean }> {  if (!code) return { coupon: null, discount: 0, freeShipping: false };

  const row = await queryOne<{
    code: string;
    description: string | null;
    discount_type: 'percentage' | 'fixed_amount' | 'free_shipping';
    discount_value: number;
    min_subtotal: number;
    max_discount: number | null;
    usage_limit: number | null;
    used_count: number;
    starts_at: string;
    expires_at: string | null;
    status: string;
  }>(
    'app_anon',
    `SELECT code, description, discount_type, discount_value, min_subtotal, max_discount,
            usage_limit, used_count, starts_at, expires_at, status
       FROM coupons WHERE code = $1`,
    [code.toUpperCase()],
  );

  if (!row) return { coupon: null, discount: 0, freeShipping: false };
  if (row.status !== 'active') return { coupon: null, discount: 0, freeShipping: false };
  if (new Date(row.starts_at) > new Date()) {
    return { coupon: null, discount: 0, freeShipping: false };
  }
  if (row.expires_at && new Date(row.expires_at) < new Date()) {
    return { coupon: null, discount: 0, freeShipping: false };
  }
  if (row.usage_limit !== null && row.used_count >= row.usage_limit) {
    return { coupon: null, discount: 0, freeShipping: false };
  }
  if (subtotal < row.min_subtotal) {
    return { coupon: null, discount: 0, freeShipping: false };
  }

  const coupon: AppliedCoupon = {
    code: row.code,
    description: row.description ?? '',
    discountType: row.discount_type,
    discountValue: row.discount_value,
    minSubtotal: row.min_subtotal,
  };

  if (row.discount_type === 'percentage') {
    let discount = Math.round((subtotal * row.discount_value) / 100);
    if (row.max_discount !== null) discount = Math.min(discount, row.max_discount);
    return { coupon, discount, freeShipping: false };
  }
  if (row.discount_type === 'fixed_amount') {
    return { coupon, discount: Math.min(row.discount_value, subtotal), freeShipping: false };
  }
  return { coupon, discount: 0, freeShipping: true };
}

/**
 * Read the cart for an already-resolved scope and recompute every money value
 * from the database. The stored unit_price is never trusted for display.
 *
 * Taking the scope as an argument (rather than resolving it here) matters: a
 * cookie written earlier in the same request is not readable back through
 * `cookies().get()`, so a guest cart created by `addToCart` would otherwise be
 * read back as empty.
 */
async function loadCart(scope: CartScope, couponCode?: string | null): Promise<Cart> {
  const cartId = await ensureCart(scope, false);

  if (!cartId) {
    return {
      id: null,
      lines: [],
      totals: computeTotals([]),
      coupon: null,
      freeShipping: false,
      itemCount: 0,
    };
  }

  const rows = await query<{
    id: string;
    variantId: string;
    productId: string;
    productSlug: string;
    productName: string;
    colorName: string;
    colorHex: string;
    sizeLabel: string;
    currentPrice: number;
    compareAt: number | null;
    quantity: number;
    imageUrl: string;
    available: number;
  }>(
    scope.role,
    `SELECT ci.id, ci.variant_id AS "variantId", ci.quantity,
            v.price AS "currentPrice", v.compare_at AS "compareAt",
            v.product_id AS "productId", v.color_name AS "colorName",
            v.color_hex AS "colorHex", v.size_label AS "sizeLabel",
            p.slug AS "productSlug", p.name AS "productName",
            COALESCE((SELECT pi.url FROM product_images pi WHERE pi.product_id = p.id
                       ORDER BY pi.sort_order LIMIT 1), '/products/placeholder.svg') AS "imageUrl",
            GREATEST(COALESCE(i.on_hand,0) - COALESCE(i.reserved,0), 0) AS available
       FROM cart_items ci
       JOIN product_variants v ON v.id = ci.variant_id
       JOIN products p ON p.id = v.product_id
       LEFT JOIN inventory i ON i.variant_id = v.id
      WHERE ci.cart_id = $1
      ORDER BY ci.created_at`,
    [cartId],
    scope.ctx,
  );

  const lines: CartLine[] = rows.map((r) => {
    const maxQuantity = Math.max(1, r.available);
    const quantity = Math.min(r.quantity, maxQuantity);
    return {
      id: r.id,
      variantId: r.variantId,
      productId: r.productId,
      productSlug: r.productSlug,
      productName: r.productName,
      colorName: r.colorName,
      colorHex: r.colorHex,
      sizeLabel: r.sizeLabel,
      unitPrice: r.currentPrice,
      compareAt: r.compareAt,
      quantity,
      lineTotal: r.currentPrice * quantity,
      imageUrl: r.imageUrl,
      available: r.available,
      maxQuantity,
    };
  });

  const subtotal = lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
  const applied = await readCoupon(scope, couponCode ?? null, subtotal);

  const totals = computeTotals(
    lines.map((l) => ({ unitPrice: l.unitPrice, quantity: l.quantity })),
    { discount: applied.discount, freeShipping: applied.freeShipping },
  );

  return {
    id: cartId,
    lines,
    totals,
    coupon: applied.coupon,
    freeShipping: applied.freeShipping,
    itemCount: lines.reduce((sum, l) => sum + l.quantity, 0),
  };
}

/** Public entry point: resolve the scope, then read the cart. */
export async function getCart(
  session: Session | null,
  couponCode?: string | null,
): Promise<Cart> {
  const scope = await cartScope(session);
  return loadCart(scope, couponCode);
}

export class CartError extends Error {}

/** Adds a variant to the cart, enforcing stock and the size rule server-side. */
export async function addToCart(
  session: Session | null,
  input: { variantId: string; quantity: number },
): Promise<Cart> {
  const scope = await cartScope(session, true);
  const quantity = Math.max(1, Math.min(10, Math.floor(input.quantity)));

  const variant = await queryOne<{
    id: string;
    productId: string;
    price: number;
    productStatus: string;
    available: number;
    sizeLabel: string;
  }>(
    'app_anon',
    `SELECT v.id, v.product_id AS "productId", v.price, v.size_label AS "sizeLabel",
            p.status AS "productStatus",
            GREATEST(COALESCE(i.on_hand,0) - COALESCE(i.reserved,0), 0) AS available
       FROM product_variants v
       JOIN products p ON p.id = v.product_id
       LEFT JOIN inventory i ON i.variant_id = v.id
      WHERE v.id = $1 AND v.is_active`,
    [input.variantId],
  );

  if (!variant) throw new CartError('That option is no longer available.');
  if (variant.productStatus !== 'active') {
    throw new CartError('That product is not currently on sale.');
  }
  if (!variant.sizeLabel) {
    throw new CartError('Choose a size before adding this to your bag.');
  }
  if (variant.available <= 0) {
    throw new CartError(`Size ${variant.sizeLabel} is sold out.`);
  }

  const cartId = await ensureCart(scope);
  if (!cartId) throw new CartError('Could not open your bag.');

  const existing = await queryOne<{ id: string; quantity: number }>(
    scope.role,
    'SELECT id, quantity FROM cart_items WHERE cart_id = $1 AND variant_id = $2',
    [cartId, variant.id],
    scope.ctx,
  );

  const target = Math.min((existing?.quantity ?? 0) + quantity, variant.available, 10);

  if (existing) {
    await query(
      scope.role,
      'UPDATE cart_items SET quantity = $2 WHERE id = $1',
      [existing.id, target],
      scope.ctx,
    );
  } else {
    await query(
      scope.role,
      'INSERT INTO cart_items (cart_id, variant_id, quantity, unit_price) VALUES ($1,$2,$3,$4)',
      [cartId, variant.id, target, variant.price],
      scope.ctx,
    );
  }

  await query(scope.role, 'UPDATE carts SET updated_at = now() WHERE id = $1', [cartId], scope.ctx);
  return loadCart(scope);
}

export async function updateCartItem(
  session: Session | null,
  itemId: string,
  quantity: number,
): Promise<Cart> {
  const scope = await cartScope(session, true);
  const cartId = await ensureCart(scope);
  if (!cartId) throw new CartError('Could not open your bag.');

  const line = await queryOne<{ id: string; available: number }>(
    scope.role,
    `SELECT ci.id, GREATEST(COALESCE(i.on_hand,0) - COALESCE(i.reserved,0), 0) AS available
       FROM cart_items ci
       JOIN product_variants v ON v.id = ci.variant_id
       LEFT JOIN inventory i ON i.variant_id = v.id
      WHERE ci.id = $1 AND ci.cart_id = $2`,
    [itemId, cartId],
    scope.ctx,
  );

  if (!line) throw new CartError('That item is not in your bag.');

  if (quantity <= 0) {
    await query(scope.role, 'DELETE FROM cart_items WHERE id = $1', [itemId], scope.ctx);
    return getCart(session);
  }

  const capped = Math.min(quantity, line.available, 10);
  await query(scope.role, 'UPDATE cart_items SET quantity = $2 WHERE id = $1', [itemId, capped], scope.ctx);
  return loadCart(scope);
}

export async function removeCartItem(session: Session | null, itemId: string): Promise<Cart> {
  const scope = await cartScope(session, true);
  const cartId = await ensureCart(scope);
  if (!cartId) throw new CartError('Could not open your bag.');

  await query(scope.role, 'DELETE FROM cart_items WHERE id = $1 AND cart_id = $2', [itemId, cartId], scope.ctx);
  return loadCart(scope);
}

/** Move a guest cart onto the customer's account at sign-in. */
export async function mergeGuestCart(session: Session): Promise<void> {
  const store = await cookies();
  const key = store.get(CART_COOKIE)?.value;
  if (!key) return;

  const guestCart = await queryOne<{ id: string }>(
    'app_service',
    'SELECT id FROM carts WHERE session_key = $1',
    [key],
  );
  if (!guestCart) return;

  const userCart = await queryOne<{ id: string }>(
    'app_service',
    'SELECT id FROM carts WHERE user_id = $1',
    [session.userId],
  );

  if (!userCart) {
    await query('app_service', 'UPDATE carts SET user_id = $2 WHERE id = $1', [
      guestCart.id,
      session.userId,
    ]);
    return;
  }

  const guestItems = await query<{ variantId: string; quantity: number; unitPrice: number }>(
    'app_service',
    'SELECT variant_id AS "variantId", quantity, unit_price AS "unitPrice" FROM cart_items WHERE cart_id = $1',
    [guestCart.id],
  );

  for (const item of guestItems) {
    const existing = await queryOne<{ id: string; quantity: number }>(
      'app_service',
      'SELECT id, quantity FROM cart_items WHERE cart_id = $1 AND variant_id = $2',
      [userCart.id, item.variantId],
    );
    if (existing) {
      await query('app_service', 'UPDATE cart_items SET quantity = $2 WHERE id = $1', [
        existing.id,
        existing.quantity + item.quantity,
      ]);
    } else {
      await query(
        'app_service',
        'INSERT INTO cart_items (cart_id, variant_id, quantity, unit_price) VALUES ($1,$2,$3,$4)',
        [userCart.id, item.variantId, item.quantity, item.unitPrice],
      );
    }
  }

  await query('app_service', 'DELETE FROM cart_items WHERE cart_id = $1', [guestCart.id]);
  await query('app_service', 'DELETE FROM carts WHERE id = $1', [guestCart.id]);
}

/** Current request session + cart scope in one call. */
export async function currentContext() {
  const session = await getSession();
  return { session, scope: await cartScope(session) };
}

export { withDb };
