import { cookies } from 'next/headers';
import { jsonError, jsonOk, readJson } from '@sc/app-core/http';
import { randomBytes } from 'node:crypto';
import { addToCart, setCartQuantity } from '@/lib/commerce';
import { currentBuyer } from '@/lib/session';

const GUEST_CART_COOKIE = 'mk_cart';

function guestKey(cookieStore: Awaited<ReturnType<typeof cookies>>) {
  return cookieStore.get(GUEST_CART_COOKIE)?.value ?? randomBytes(16).toString('hex');
}

export async function POST(request: Request) {
  const body = await readJson(request);
  const listingId = typeof body?.listingId === 'string' ? body.listingId : '';
  const quantity = typeof body?.quantity === 'number' ? body.quantity : 1;

  if (!listingId) return jsonError(400, 'bad_request', 'A listing is required.');

  const cookieStore = await cookies();
  const key = guestKey(cookieStore);
  const buyer = await currentBuyer();

  const result = await addToCart({
    context: { sessionKey: key, userId: buyer?.id ?? null },
    listingId,
    quantity,
  });

  if (!result.ok) return jsonError(422, 'rejected', result.error);

  const response = jsonOk({ ok: true });
  response.headers.append(
    'Set-Cookie',
    `${GUEST_CART_COOKIE}=${encodeURIComponent(key)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${60 * 60 * 24 * 30}`,
  );
  return response;
}

export async function PUT(request: Request) {
  const body = await readJson(request);
  const listingId = typeof body?.listingId === 'string' ? body.listingId : '';
  const quantity = typeof body?.quantity === 'number' ? body.quantity : 0;

  if (!listingId) return jsonError(400, 'bad_request', 'A listing is required.');

  const cookieStore = await cookies();
  const key = cookieStore.get(GUEST_CART_COOKIE)?.value ?? null;
  const buyer = await currentBuyer();

  const result = await setCartQuantity({
    context: { sessionKey: key, userId: buyer?.id ?? null },
    listingId,
    quantity,
  });

  if (!result.ok) return jsonError(422, 'rejected', result.error);
  return jsonOk({ ok: true });
}
