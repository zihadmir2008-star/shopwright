'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { query, queryOne } from '@/db/client';
import { getSession } from '@/lib/auth';

async function customerCtx() {
  const session = await getSession();
  if (!session) throw new Error('Sign in required');
  return { userId: session.userId, appRole: 'customer' };
}

const addressSchema = z.object({
  label: z.string().trim().min(1).max(40),
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(6).max(40),
  line1: z.string().trim().min(3).max(160),
  line2: z.string().trim().max(160).optional(),
  city: z.string().trim().min(1).max(80),
  region: z.string().trim().max(80).optional(),
  postalCode: z.string().trim().min(2).max(20),
  country: z.string().trim().length(2).toUpperCase(),
  isDefault: z.boolean().optional(),
});

export type AccountState = { ok: boolean; message?: string; fieldErrors?: Record<string, string> };

export async function saveAddressAction(
  _prev: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const parsed = addressSchema.safeParse({
    label: formData.get('label') || 'Default',
    fullName: formData.get('fullName'),
    phone: formData.get('phone'),
    line1: formData.get('line1'),
    line2: formData.get('line2') || undefined,
    city: formData.get('city'),
    region: formData.get('region') || undefined,
    postalCode: formData.get('postalCode'),
    country: formData.get('country') || 'US',
    isDefault: formData.get('isDefault') === 'on',
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'form');
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { ok: false, message: 'Please correct the highlighted fields.', fieldErrors };
  }

  const ctx = await customerCtx();
  const data = parsed.data;

  try {
    await query(
      'app_customer',
      `INSERT INTO addresses (user_id, label, full_name, phone, line1, line2, city, region,
                             postal_code, country, is_default)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [
        ctx.userId,
        data.label,
        data.fullName,
        data.phone,
        data.line1,
        data.line2 ?? null,
        data.city,
        data.region ?? null,
        data.postalCode,
        data.country,
        data.isDefault,
      ],
      ctx,
    );

    if (data.isDefault) {
      await query(
        'app_customer',
        'UPDATE addresses SET is_default = false WHERE user_id = $1',
        [ctx.userId],
        ctx,
      );
    }
  } catch {
    return { ok: false, message: 'We could not save that address. Please try again.' };
  }

  revalidatePath('/account/addresses');
  return { ok: true, message: 'Address saved.' };
}

export async function deleteAddressAction(formData: FormData): Promise<void> {
  const id = z.string().uuid().safeParse(formData.get('id'));
  if (!id.success) return;

  const ctx = await customerCtx();
  // The RLS policy scopes the delete to the signed-in customer's own rows.
  await query('app_customer', 'DELETE FROM addresses WHERE id = $1', [id.data], ctx);
  revalidatePath('/account/addresses');
}

export async function setDefaultAddressAction(formData: FormData): Promise<void> {
  const id = z.string().uuid().safeParse(formData.get('id'));
  if (!id.success) return;

  const ctx = await customerCtx();
  await query('app_customer', 'UPDATE addresses SET is_default = false WHERE user_id = $1', [
    ctx.userId,
  ], ctx);
  await query('app_customer', 'UPDATE addresses SET is_default = true WHERE id = $1', [
    id.data,
  ], ctx);
  revalidatePath('/account/addresses');
}

const profileSchema = z.object({
  firstName: z.string().trim().min(1, 'Enter your first name.').max(80),
  lastName: z.string().trim().min(1, 'Enter your last name.').max(80),
  phone: z.string().trim().max(40).optional(),
});

export async function updateProfileAction(
  _prev: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const parsed = profileSchema.safeParse({
    firstName: formData.get('firstName'),
    lastName: formData.get('lastName'),
    phone: formData.get('phone') || undefined,
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'form');
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { ok: false, message: 'Please correct the highlighted fields.', fieldErrors };
  }

  const ctx = await customerCtx();
  await query(
    'app_customer',
    'UPDATE profiles SET first_name = $2, last_name = $3, phone = $4 WHERE id = $1',
    [ctx.userId, parsed.data.firstName, parsed.data.lastName, parsed.data.phone ?? null],
    ctx,
  );

  revalidatePath('/account/profile');
  return { ok: true, message: 'Profile updated.' };
}

export async function toggleWishlistAction(formData: FormData): Promise<void> {
  const productId = z.string().uuid().safeParse(formData.get('productId'));
  if (!productId.success) return;

  const session = await getSession();
  if (!session) return;

  const ctx = { userId: session.userId, appRole: 'customer' };

  const wishlist = await queryOne<{ id: string }>(
    'app_customer',
    'SELECT id FROM wishlists WHERE user_id = $1',
    [ctx.userId],
    ctx,
  );

  let wishlistId = wishlist?.id;
  if (!wishlistId) {
    const created = await queryOne<{ id: string }>(
      'app_customer',
      'INSERT INTO wishlists (user_id) VALUES ($1) RETURNING id',
      [ctx.userId],
      ctx,
    );
    wishlistId = created?.id ?? '';
  }
  if (!wishlistId) return;

  const existing = await queryOne<{ wishlist_id: string }>(
    'app_customer',
    'SELECT wishlist_id FROM wishlist_items WHERE wishlist_id = $1 AND product_id = $2',
    [wishlistId, productId.data],
    ctx,
  );

  if (existing) {
    await query(
      'app_customer',
      'DELETE FROM wishlist_items WHERE wishlist_id = $1 AND product_id = $2',
      [wishlistId, productId.data],
      ctx,
    );
  } else {
    await query(
      'app_customer',
      'INSERT INTO wishlist_items (wishlist_id, product_id) VALUES ($1,$2)',
      [wishlistId, productId.data],
      ctx,
    );
  }

  revalidatePath('/wishlist');
}
