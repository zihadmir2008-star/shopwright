'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { withDb } from '@/db/client';
import { getSession } from '@/lib/auth';
import { cartScope, ensureCart, evaluateCoupon } from '@/lib/cart';
import { computeTotals, TAX_RATE } from '@/lib/money';

export type CheckoutState = {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string>;
};

const addressSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  shippingName: z.string().trim().min(2, 'Enter the recipient’s name.').max(120),
  shippingPhone: z.string().trim().min(6, 'Enter a contact phone number.').max(40),
  line1: z.string().trim().min(3, 'Enter the street address.').max(160),
  line2: z.string().trim().max(160).optional(),
  city: z.string().trim().min(1, 'Enter the city.').max(80),
  region: z.string().trim().max(80).optional(),
  postalCode: z.string().trim().min(2, 'Enter the postal code.').max(20),
  country: z.string().trim().length(2, 'Use a two-letter country code.').toUpperCase(),
  shippingTier: z.enum(['standard', 'express']).default('standard'),
  couponCode: z.string().trim().toUpperCase().optional(),
});

export async function placeOrderAction(
  _prev: CheckoutState,
  formData: FormData,
): Promise<CheckoutState> {
  const parsed = addressSchema.safeParse({
    email: formData.get('email'),
    shippingName: formData.get('shippingName'),
    shippingPhone: formData.get('shippingPhone'),
    line1: formData.get('line1'),
    line2: formData.get('line2') || undefined,
    city: formData.get('city'),
    region: formData.get('region') || undefined,
    postalCode: formData.get('postalCode'),
    country: formData.get('country') || 'US',
    shippingTier: formData.get('shippingTier') || 'standard',
    couponCode: formData.get('couponCode') || undefined,
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'form');
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { ok: false, message: 'Please correct the highlighted fields.', fieldErrors };
  }

  const input = parsed.data;
  const session = await getSession();
  const scope = await cartScope(session);

  let orderId: string;
  try {
    orderId = await withDb(
      'app_service',
      async (client) => {      /* ---------------------------------------------------------- */
      /* 1. Re-read the cart and recompute every money value.      */
      /*    Nothing the browser sent is trusted.                    */
      /* ---------------------------------------------------------- */
      const cartId = await ensureCart(scope);
      if (!cartId) throw new Error('Your bag is empty.');

      const cartRows = await client.query(
        `SELECT ci.id, ci.quantity, v.id AS variant_id, v.price, v.compare_at, v.sku,
                v.color_name, v.color_hex, v.size_label, v.product_id,
                p.name AS product_name, p.slug AS product_slug,
                GREATEST(COALESCE(i.on_hand,0) - COALESCE(i.reserved,0), 0) AS available
           FROM cart_items ci
           JOIN product_variants v ON v.id = ci.variant_id
           JOIN products p ON p.id = v.product_id
           LEFT JOIN inventory i ON i.variant_id = v.id
          WHERE ci.cart_id = $1`,
        [cartId],
      );

      if (cartRows.rows.length === 0) throw new Error('Your bag is empty.');

      for (const row of cartRows.rows) {
        if (row.available <= 0) {
          throw new Error(
            `Size ${row.size_label} of ${row.product_name} has sold out. Remove it to continue.`,
          );
        }
        if (row.quantity > row.available) {
          throw new Error(
            `Only ${row.available} of size ${row.size_label} of ${row.product_name} left. Adjust the quantity and try again.`,
          );
        }
      }

      const lines = cartRows.rows.map((r) => ({
        variantId: r.variant_id as string,
        sku: r.sku as string,
        productId: r.product_id as string,
        name: r.product_name as string,
        colorName: r.color_name as string,
        sizeLabel: r.size_label as string,
        unitPrice: r.price as number,
        compareAt: r.compare_at as number | null,
        quantity: r.quantity as number,
        productSlug: r.product_slug as string,
      }));

      const subtotal = lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
      const applied = await evaluateCoupon(input.couponCode || null, subtotal);
      const totals = computeTotals(
        lines.map((l) => ({ unitPrice: l.unitPrice, quantity: l.quantity })),
        {
          discount: applied.discount,
          freeShipping: applied.freeShipping,
          shippingTier: input.shippingTier,
          taxRate: TAX_RATE,
        },
      );

      /* ---------------------------------------------------------- */
      /* 2. Create the order.                                       */
      /* ---------------------------------------------------------- */
      const orderId = randomUUID();
      const orderNumber = `CRN-${orderId.slice(0, 6).toUpperCase()}`;
      const idempotencyKey = String(formData.get('idempotencyKey') ?? orderId);

      await client.query(
        `INSERT INTO orders (id, order_number, user_id, email, status, payment_status,
                             payment_method, subtotal, discount_total, shipping_total,
                             tax_total, grand_total, currency, coupon_code,
                             shipping_name, shipping_phone, shipping_address, idempotency_key)
         VALUES ($1,$2,$3,$4,'pending','pending','test',$5,$6,$7,$8,$9,'USD',$10,$11,$12,$13::jsonb,$14)`,
        [
          orderId,
          orderNumber,
          session?.userId ?? null,
          input.email,
          totals.subtotal,
          totals.discount,
          totals.shipping,
          totals.tax,
          totals.grandTotal,
          applied.coupon?.code ?? null,
          input.shippingName,
          input.shippingPhone,
          JSON.stringify({
            line1: input.line1,
            line2: input.line2 ?? null,
            city: input.city,
            region: input.region ?? null,
            postalCode: input.postalCode,
            country: input.country,
          }),
          idempotencyKey,
        ],
      );

      /* ---------------------------------------------------------- */
      /* 3. Order items, priced from the database.                  */
      /* ---------------------------------------------------------- */
      for (const line of lines) {
        const imageUrl = await client.query(
          `SELECT url FROM product_images WHERE product_id = $1 ORDER BY sort_order LIMIT 1`,
          [line.productId],
        );
        await client.query(
          `INSERT INTO order_items (order_id, product_id, variant_id, sku, name, color_name,
                                    size_label, unit_price, quantity, line_total, image_url)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
          [
            orderId,
            line.productId,
            line.variantId,
            line.sku,
            line.name,
            line.colorName,
            line.sizeLabel,
            line.unitPrice,
            line.quantity,
            line.unitPrice * line.quantity,
            imageUrl.rows[0]?.url ?? null,
          ],
        );
      }

      /* ---------------------------------------------------------- */
      /* 4. Decrement stock — conditionally, so a concurrent order  */
      /*    cannot drive stock negative.                            */
      /* ---------------------------------------------------------- */
      for (const line of lines) {
        const updated = await client.query(
          `UPDATE inventory
              SET on_hand = on_hand - $2, updated_at = now()
            WHERE variant_id = $1 AND (on_hand - reserved) >= $2`,
          [line.variantId, line.quantity],
        );
        if (updated.rowCount !== 1) {
          throw new Error(
            `${line.name} (size ${line.sizeLabel}) sold out while you were checking out. Nothing has been charged.`,
          );
        }
        await client.query(
          `INSERT INTO inventory_movements (variant_id, delta, reason, note, actor_id)
           VALUES ($1,$2,'sale',$3,$4)`,
          [
            line.variantId,
            -line.quantity,
            `Order ${orderNumber}`,
            session?.userId ?? null,
          ],
        );
      }

      /* ---------------------------------------------------------- */
      /* 5. Payment record + event log + coupon redemption.         */
      /* ---------------------------------------------------------- */
      const paymentId = randomUUID();
      await client.query(
        `INSERT INTO payments (id, order_id, provider, provider_ref, amount, currency, status, method, idempotency_key)
         VALUES ($1,$2,'test',$3,$4,'USD','paid','test',$5)`,
        [paymentId, orderId, `test_${orderId.slice(0, 8)}`, totals.grandTotal, `pay_${idempotencyKey}`],
      );
      await client.query(
        `INSERT INTO payment_events (payment_id, event_type, payload)
         VALUES ($1,'payment.succeeded',$2::jsonb)`,
        [paymentId, JSON.stringify({ amount: totals.grandTotal, provider: 'test' })],
      );
      await client.query(
        `INSERT INTO order_events (order_id, status, note, actor_id) VALUES ($1,'paid',$2,$3)`,
        [orderId, 'Payment captured (test provider).', session?.userId ?? null],
      );

      if (applied.coupon) {
        const coupon = await client.query(
          'SELECT id FROM coupons WHERE code = $1',
          [applied.coupon.code],
        );
        if (coupon.rows[0]) {
          await client.query(
            `INSERT INTO coupon_redemptions (coupon_id, order_id, user_id, amount)
             VALUES ($1,$2,$3,$4)`,
            [coupon.rows[0].id, orderId, session?.userId ?? null, applied.discount],
          );
          await client.query(
            'UPDATE coupons SET used_count = used_count + 1 WHERE id = $1',
            [coupon.rows[0].id],
          );
        }
      }

      /* ---------------------------------------------------------- */
      /* 6. Empty the cart.                                         */
      /* ---------------------------------------------------------- */
      await client.query('DELETE FROM cart_items WHERE cart_id = $1', [cartId]);

      await client.query(
        `INSERT INTO audit_logs (actor_id, actor_email, action, entity_type, entity_id, after_state)
         VALUES ($1,$2,'order.create','order',$3,$4::jsonb)`,
        [
          session?.userId ?? null,
          session?.email ?? input.email,
          orderId,
          JSON.stringify({
            orderNumber,
            grandTotal: totals.grandTotal,
            items: lines.length,
          }),
        ],
      );

      return orderId;
      },
      scope.ctx,
    );
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error
          ? error.message
          : 'We could not place your order. Please try again.',
    };
  }

  revalidatePath('/cart');
  revalidatePath('/account/orders');
  redirect(`/order/${orderId}/confirmation`);
}
