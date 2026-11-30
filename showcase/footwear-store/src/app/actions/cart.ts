'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getSession } from '@/lib/auth';
import { CartError, addToCart, getCart, removeCartItem, updateCartItem } from '@/lib/cart';

export type ActionState = { ok: boolean; message?: string };

const addSchema = z.object({
  variantId: z.string().uuid('Choose a valid option.'),
  quantity: z.coerce.number().int().min(1).max(10).default(1),
});

export async function addToCartAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = addSchema.safeParse({
    variantId: formData.get('variantId'),
    quantity: formData.get('quantity') ?? 1,
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? 'Invalid selection.' };
  }

  try {
    const session = await getSession();
    await addToCart(session, parsed.data);
    revalidatePath('/cart');
    return { ok: true, message: 'Added to your bag.' };
  } catch (error) {
    if (error instanceof CartError) return { ok: false, message: error.message };
    return { ok: false, message: 'We could not add that to your bag. Please try again.' };
  }
}

const updateSchema = z.object({
  itemId: z.string().uuid(),
  quantity: z.coerce.number().int().min(0).max(10),
});

export async function updateCartItemAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = updateSchema.safeParse({
    itemId: formData.get('itemId'),
    quantity: formData.get('quantity'),
  });
  if (!parsed.success) return { ok: false, message: 'Invalid quantity.' };

  try {
    const session = await getSession();
    await updateCartItem(session, parsed.data.itemId, parsed.data.quantity);
    revalidatePath('/cart');
    return { ok: true };
  } catch (error) {
    if (error instanceof CartError) return { ok: false, message: error.message };
    return { ok: false, message: 'We could not update that item.' };
  }
}

export async function removeCartItemAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = z.string().uuid().safeParse(formData.get('itemId'));
  if (!parsed.success) return { ok: false, message: 'Invalid item.' };

  try {
    const session = await getSession();
    await removeCartItem(session, parsed.data);
    revalidatePath('/cart');
    return { ok: true };
  } catch {
    return { ok: false, message: 'We could not remove that item.' };
  }
}

export async function checkoutAction(formData: FormData): Promise<void> {
  const orderId = formData.get('orderId');
  if (typeof orderId === 'string' && orderId) {
    redirect(`/order/${orderId}/confirmation`);
  }
  redirect('/checkout');
}
