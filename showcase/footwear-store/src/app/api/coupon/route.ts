import { NextResponse } from 'next/server';
import { evaluateCoupon } from '@/lib/cart';

export async function POST(request: Request) {
  const form = await request.formData();
  const raw = String(form.get('code') ?? '').trim().toUpperCase();

  const { coupon, discount } = await evaluateCoupon(raw || null, 1);

  if (!coupon) {
    const url = new URL('/cart', request.url);
    url.searchParams.set('couponError', 'That code is not valid for this order.');
    return NextResponse.redirect(url);
  }

  const url = new URL('/cart', request.url);
  url.searchParams.set('coupon', coupon.code);
  url.searchParams.set('couponNote', `${coupon.code} applied`);
  return NextResponse.redirect(url);
}
