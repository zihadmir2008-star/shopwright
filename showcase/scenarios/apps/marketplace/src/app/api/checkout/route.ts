import { cookies } from 'next/headers';
import { jsonError, jsonOk } from '@sc/app-core/http';
import { placeOrder } from '@/lib/commerce';
import { currentBuyer } from '@/lib/session';

export async function POST() {
  const buyer = await currentBuyer();
  if (!buyer) return jsonError(401, 'unauthenticated', 'Sign in to place the order.');

  const guestKey = (await cookies()).get('mk_cart')?.value ?? undefined;

  const result = await placeOrder({ buyerId: buyer.id, sessionKey: guestKey });

  if (!result.ok) {
    const status = result.code === 'empty' ? 400 : result.code === 'stock' ? 409 : 422;
    return jsonError(status, result.code, result.error);
  }

  return jsonOk({
    ok: true,
    reference: result.reference,
    totalCents: result.totalCents,
    sellers: result.sellers,
  });
}
