import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

import {
  addLine,
  CART_COOKIE,
  mergeLines,
  parseCartCookie,
  removeLine,
  serializeCartCookie,
  setQuantity,
} from '@/lib/cart';
import { addToCartSchema } from '@/lib/validation';

/**
 * The cart endpoint.
 *
 * It accepts a variant and a quantity, and nothing else. A price sent by the
 * browser is ignored because the server prices the cart on every read.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const form = await request.formData();
  const intent = readField(form.get('intent')) ?? 'add';
  const variantId = readField(form.get('variantId')) ?? '';
  const quantity = readField(form.get('quantity')) ?? '1';

  const existing = parseCartCookie(request.cookies.get(CART_COOKIE)?.value);

  let lines;
  try {
    if (intent === 'remove') {
      lines = removeLine(existing, variantId);
    } else if (intent === 'setQuantity') {
      const parsed = addToCartSchema.safeParse({ variantId, quantity });
      lines = parsed.success ? setQuantity(existing, variantId, parsed.data.quantity) : existing;
    } else {
      const parsed = addToCartSchema.safeParse({ variantId, quantity });
      lines = parsed.success
        ? addLine(existing, { variantId: parsed.data.variantId, quantity: parsed.data.quantity })
        : existing;
    }
  } catch {
    lines = existing;
  }

  // The location is a path, not an absolute URL. Building the URL from the
  // request would take the origin from the Host header, and a request with a
  // forged Host would send the shopper to another site.
  const response = new NextResponse(null, {
    status: 303,
    headers: { location: '/cart' },
  });
  response.cookies.set(CART_COOKIE, serializeCartCookie(mergeLines(lines)), {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}

function readField(value: FormDataEntryValue | null): string | undefined {
  if (typeof value !== 'string') return undefined;
  return value;
}
