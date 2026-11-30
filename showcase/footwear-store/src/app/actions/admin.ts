'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { query, queryOne, withDb } from '@/db/client';
import { dbContextFor, requireStaff, type Session } from '@/lib/auth';

export type AdminState = { ok: boolean; message?: string; fieldErrors?: Record<string, string> };

/**
 * Resolve the acting staff member and the database scope for a mutation.
 *
 * `requireStaff(permission)` enforces the permission matrix; the scoped
 * Postgres role then enforces the same thing again through RLS. A hidden
 * button is not the control — these two layers are.
 */
async function staffCtx(permission: string): Promise<{
  session: Session;
  role: ReturnType<typeof dbContextFor>['role'];
  ctx: ReturnType<typeof dbContextFor>['ctx'];
}> {
  const session = await requireStaff(permission);
  const { role, ctx } = dbContextFor(session);
  return { session, role, ctx };
}

async function audit(
  session: Session,
  action: string,
  entityType: string,
  entityId: string,
  after: unknown,
) {
  await query(
    'app_service',
    `INSERT INTO audit_logs (actor_id, actor_email, action, entity_type, entity_id, after_state)
     VALUES ($1,$2,$3,$4,$5,$6::jsonb)`,
    [session.userId, session.email, action, entityType, entityId, JSON.stringify(after)],
  );
}

/* ------------------------------------------------------------------ */
/* Orders                                                              */
/* ------------------------------------------------------------------ */

const ORDER_STATUSES = [
  'pending',
  'paid',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'refunded',
] as const;

export async function updateOrderStatusAction(formData: FormData): Promise<void> {
  const orderId = z.string().uuid().safeParse(formData.get('orderId'));
  const status = z.enum(ORDER_STATUSES).safeParse(formData.get('status'));
  if (!orderId.success || !status.success) return;

  const note = String(formData.get('note') ?? '').trim().slice(0, 500) || null;

  const { session, role, ctx } = await staffCtx('orders.write');

  await withDb(
    role,
    async (client) => {
      const updated = await client.query(
        'UPDATE orders SET status = $2, updated_at = now() WHERE id = $1',
        [orderId.data, status.data],
      );
      if (updated.rowCount !== 1) {
        throw new Error('That order could not be found.');
      }
      await client.query(
        'INSERT INTO order_events (order_id, status, note, actor_id) VALUES ($1,$2,$3,$4)',
        [orderId.data, status.data, note, session.userId],
      );
    },
    ctx,
  );

  await audit(session, `order.status.${status.data}`, 'order', orderId.data, { status: status.data });
  revalidatePath('/admin/orders');
  revalidatePath(`/admin/orders/${orderId.data}`);
}

export async function refundOrderAction(formData: FormData): Promise<void> {
  const orderId = z.string().uuid().safeParse(formData.get('orderId'));
  if (!orderId.success) return;

  const { session, role, ctx } = await staffCtx('orders.write');

  await withDb(
    role,
    async (client) => {
      const order = await client.query(
        'SELECT grand_total FROM orders WHERE id = $1',
        [orderId.data],
      );
      if (order.rowCount !== 1) throw new Error('That order could not be found.');

      await client.query(
        `UPDATE payments SET status = 'refunded' WHERE order_id = $1 AND status <> 'refunded'`,
        [orderId.data],
      );
      await client.query(
        `UPDATE orders SET status = 'refunded', payment_status = 'refunded', updated_at = now()
          WHERE id = $1`,
        [orderId.data],
      );
      await client.query(
        `INSERT INTO order_events (order_id, status, note, actor_id)
         VALUES ($1,'refunded','Refund recorded (test provider).',$2)`,
        [orderId.data, session.userId],
      );
    },
    ctx,
  );

  await audit(session, 'order.refund', 'order', orderId.data, {});
  revalidatePath('/admin/orders');
}

/* ------------------------------------------------------------------ */
/* Inventory                                                           */
/* ------------------------------------------------------------------ */

export async function adjustInventoryAction(formData: FormData): Promise<void> {
  const variantId = z.string().uuid().safeParse(formData.get('variantId'));
  const delta = z.coerce.number().int().min(-999).max(999).safeParse(formData.get('delta'));
  const reason = z
    .enum(['restock', 'sale', 'return', 'adjustment', 'damage', 'reservation'])
    .safeParse(formData.get('reason'));
  if (!variantId.success || !delta.success || !reason.success) return;
  if (delta.data === 0) return;

  const { session, role, ctx } = await staffCtx('inventory.write');

  await withDb(
    role,
    async (client) => {
      const updated = await client.query(
        `UPDATE inventory SET on_hand = on_hand + $2, updated_at = now()
          WHERE variant_id = $1 AND on_hand + $2 >= 0`,
        [variantId.data, delta.data],
      );
      if (updated.rowCount !== 1) {
        throw new Error('That adjustment would take stock below zero.');
      }
      await client.query(
        `INSERT INTO inventory_movements (variant_id, delta, reason, note, actor_id)
         VALUES ($1,$2,$3,$4,$5)`,
        [
          variantId.data,
          delta.data,
          reason.data,
          String(formData.get('note') ?? '').slice(0, 300) || null,
          session.userId,
        ],
      );
    },
    ctx,
  );

  await audit(session, 'inventory.adjust', 'product_variant', variantId.data, {
    delta: delta.data,
    reason: reason.data,
  });
  revalidatePath('/admin/inventory');
}

/* ------------------------------------------------------------------ */
/* Catalogue                                                           */
/* ------------------------------------------------------------------ */

const productSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2, 'Enter a product name.').max(160),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase words separated by hyphens.')
    .max(160),
  subtitle: z.string().trim().max(200).optional(),
  description: z.string().trim().min(10, 'Write a description.').max(8000),
  categoryId: z.string().uuid().optional(),
  basePrice: z.coerce.number().int().min(0, 'Price must be zero or more.').max(10_000_000),
  compareAt: z.coerce.number().int().min(0).max(10_000_000).optional(),
  status: z.enum(['draft', 'active', 'archived']),
  isFeatured: z.boolean().optional(),
  isNewArrival: z.boolean().optional(),
});

export async function saveProductAction(
  _prev: AdminState,
  formData: FormData,
): Promise<AdminState> {
  const parsed = productSchema.safeParse({
    id: formData.get('id') || undefined,
    name: formData.get('name'),
    slug: formData.get('slug'),
    subtitle: formData.get('subtitle') || undefined,
    description: formData.get('description'),
    categoryId: formData.get('categoryId') || undefined,
    basePrice: formData.get('basePrice'),
    compareAt: formData.get('compareAt') || undefined,
    status: formData.get('status'),
    isFeatured: formData.get('isFeatured') === 'on',
    isNewArrival: formData.get('isNewArrival') === 'on',
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'form');
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { ok: false, message: 'Please correct the highlighted fields.', fieldErrors };
  }

  const { session, role, ctx } = await staffCtx('products.write');
  const data = parsed.data;

  const productId = await withDb(
    role,
    async (client) => {
      if (data.id) {
        const updated = await client.query(
          `UPDATE products SET name=$2, slug=$3, subtitle=$4, description=$5, category_id=$6,
                  base_price=$7, compare_at=$8, status=$9, is_featured=$10, is_new_arrival=$11,
                  updated_at=now()
            WHERE id=$1`,
          [
            data.id,
            data.name,
            data.slug,
            data.subtitle ?? null,
            data.description,
            data.categoryId ?? null,
            data.basePrice,
            data.compareAt ?? null,
            data.status,
            data.isFeatured ?? false,
            data.isNewArrival ?? false,
          ],
        );
        if (updated.rowCount !== 1) throw new Error('That product could not be found.');
        return data.id;
      }

      const created = await client.query(
        `INSERT INTO products (name, slug, subtitle, description, category_id, base_price,
                               compare_at, status, is_featured, is_new_arrival)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
        [
          data.name,
          data.slug,
          data.subtitle ?? null,
          data.description,
          data.categoryId ?? null,
          data.basePrice,
          data.compareAt ?? null,
          data.status,
          data.isFeatured ?? false,
          data.isNewArrival ?? false,
        ],
      );
      return created.rows[0].id as string;
    },
    ctx,
  );

  await audit(session, data.id ? 'product.update' : 'product.create', 'product', productId, {
    name: data.name,
    slug: data.slug,
    status: data.status,
  });

  revalidatePath('/admin/products');
  return { ok: true, message: 'Product saved.' };
}

export async function archiveProductAction(formData: FormData): Promise<void> {
  const id = z.string().uuid().safeParse(formData.get('id'));
  if (!id.success) return;

  const { session, role, ctx } = await staffCtx('products.write');

  await withDb(
    role,
    async (client) => {
      await client.query(
        `UPDATE products SET status = 'archived', updated_at = now() WHERE id = $1`,
        [id.data],
      );
    },
    ctx,
  );

  await audit(session, 'product.archive', 'product', id.data, {});
  revalidatePath('/admin/products');
}

/* ------------------------------------------------------------------ */
/* Marketing, content and reviews                                      */
/* ------------------------------------------------------------------ */

const couponSchema = z.object({
  id: z.string().uuid().optional(),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{3,24}$/, 'Use 3–24 letters and digits.')
    .optional(),
  description: z.string().trim().max(200).optional(),
  discountType: z.enum(['percentage', 'fixed_amount', 'free_shipping']),
  discountValue: z.coerce.number().int().min(1, 'Enter a discount value.').max(1_000_000),
  minSubtotal: z.coerce.number().int().min(0).max(1_000_000),
  maxDiscount: z.coerce.number().int().min(0).max(1_000_000).optional(),
  usageLimit: z.coerce.number().int().min(1).max(1_000_000).optional(),
  status: z.enum(['active', 'inactive', 'expired']),
});

export async function saveCouponAction(
  _prev: AdminState,
  formData: FormData,
): Promise<AdminState> {
  const parsed = couponSchema.safeParse({
    id: formData.get('id') || undefined,
    code: formData.get('code') || undefined,
    description: formData.get('description') || undefined,
    discountType: formData.get('discountType'),
    discountValue: formData.get('discountValue'),
    minSubtotal: formData.get('minSubtotal') || 0,
    maxDiscount: formData.get('maxDiscount') || undefined,
    usageLimit: formData.get('usageLimit') || undefined,
    status: formData.get('status'),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'form');
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { ok: false, message: 'Please correct the highlighted fields.', fieldErrors };
  }

  const { session, role, ctx } = await staffCtx('marketing.write');
  const data = parsed.data;

  const couponId = await withDb(
    role,
    async (client) => {
      if (data.id) {
        await client.query(
          `UPDATE coupons SET description=$2, discount_type=$3, discount_value=$4,
                  min_subtotal=$5, max_discount=$6, usage_limit=$7, status=$8
            WHERE id=$1`,
          [
            data.id,
            data.description ?? null,
            data.discountType,
            data.discountValue,
            data.minSubtotal,
            data.maxDiscount ?? null,
            data.usageLimit ?? null,
            data.status,
          ],
        );
        return data.id;
      }
      if (!data.code) throw new Error('A code is required.');
      const created = await client.query(
        `INSERT INTO coupons (code, description, discount_type, discount_value, min_subtotal,
                               max_discount, usage_limit, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
        [
          data.code,
          data.description ?? null,
          data.discountType,
          data.discountValue,
          data.minSubtotal,
          data.maxDiscount ?? null,
          data.usageLimit ?? null,
          data.status,
        ],
      );
      return created.rows[0].id as string;
    },
    ctx,
  );

  await audit(session, data.id ? 'coupon.update' : 'coupon.create', 'coupon', couponId, {
    code: data.code,
  });
  revalidatePath('/admin/coupons');
  return { ok: true, message: 'Coupon saved.' };
}

export async function moderateReviewAction(formData: FormData): Promise<void> {
  const id = z.string().uuid().safeParse(formData.get('id'));
  const status = z.enum(['published', 'rejected', 'pending']).safeParse(formData.get('status'));
  if (!id.success || !status.success) return;

  const { session, role, ctx } = await staffCtx('reviews.moderate');

  await withDb(
    role,
    async (client) => {
      await client.query('UPDATE reviews SET status = $2 WHERE id = $1', [id.data, status.data]);
    },
    ctx,
  );

  await audit(session, `review.${status.data}`, 'review', id.data, {});
  revalidatePath('/admin/reviews');
}

export async function saveCmsPageAction(
  _prev: AdminState,
  formData: FormData,
): Promise<AdminState> {
  const id = z.string().uuid().safeParse(formData.get('id'));
  const title = z.string().trim().min(2, 'Enter a title.').max(200);
  const body = z.string().trim().min(10, 'Write some content.').max(60_000);
  const summary = z.string().trim().max(400).optional();
  const status = z.enum(['draft', 'published']);

  const parsedTitle = title.safeParse(formData.get('title'));
  const parsedBody = body.safeParse(formData.get('body'));
  const parsedSummary = summary.safeParse(formData.get('summary') || undefined);
  const parsedStatus = status.safeParse(formData.get('status'));

  if (!id.success || !parsedTitle.success || !parsedBody.success || !parsedStatus.success) {
    return {
      ok: false,
      message: 'Please correct the highlighted fields.',
      fieldErrors: {
        ...(parsedTitle.success ? {} : { title: parsedTitle.error.issues[0].message }),
        ...(parsedBody.success ? {} : { body: parsedBody.error.issues[0].message }),
      },
    };
  }

  const { session, role, ctx } = await staffCtx('content.write');

  await withDb(
    role,
    async (client) => {
      await client.query(
        `UPDATE cms_pages SET title=$2, summary=$3, body=$4, status=$5, updated_at=now()
          WHERE id=$1`,
        [
          id.data,
          parsedTitle.data,
          parsedSummary.success ? (parsedSummary.data ?? null) : null,
          parsedBody.data,
          parsedStatus.data,
        ],
      );
    },
    ctx,
  );

  await audit(session, 'cms.update', 'cms_page', id.data, { title: parsedTitle.data });
  revalidatePath('/admin/content');
  return { ok: true, message: 'Page saved.' };
}

export async function toggleCouponStatusAction(formData: FormData): Promise<void> {
  const id = z.string().uuid().safeParse(formData.get('id'));
  if (!id.success) return;

  const { session, role, ctx } = await staffCtx('marketing.write');

  await withDb(
    role,
    async (client) => {
      await client.query(
        `UPDATE coupons SET status = CASE WHEN status = 'active' THEN 'inactive' ELSE 'active' END
          WHERE id = $1`,
        [id.data],
      );
    },
    ctx,
  );

  await audit(session, 'coupon.toggle', 'coupon', id.data, {});
  revalidatePath('/admin/coupons');
}

/* ------------------------------------------------------------------ */
/* Staff                                                               */
/* ------------------------------------------------------------------ */

export async function updateUserRoleAction(formData: FormData): Promise<void> {
  const userId = z.string().uuid().safeParse(formData.get('userId'));
  const roleId = z.string().uuid().safeParse(formData.get('roleId'));
  if (!userId.success || !roleId.success) return;

  const { session, role, ctx } = await staffCtx('staff.manage');

  await withDb(
    role,
    async (client) => {
      await client.query(
        'DELETE FROM user_roles WHERE user_id = $1 AND role_id <> $2',
        [userId.data, roleId.data],
      );
      await client.query(
        `INSERT INTO user_roles (user_id, role_id, granted_by) VALUES ($1,$2,$3)
         ON CONFLICT (user_id, role_id) DO UPDATE SET role_id = EXCLUDED.role_id`,
        [userId.data, roleId.data, session.userId],
      );
    },
    ctx,
  );

  await audit(session, 'staff.role.change', 'profile', userId.data, { roleId: roleId.data });
  revalidatePath('/admin/staff');
}
