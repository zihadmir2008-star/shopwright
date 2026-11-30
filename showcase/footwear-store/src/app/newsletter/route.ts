import { NextResponse } from 'next/server';
import { z } from 'zod';
import { queryOne } from '@/db/client';

export async function POST(request: Request) {
  const form = await request.formData();
  const parsed = z.string().trim().toLowerCase().email().safeParse(form.get('email'));

  const url = new URL('/', request.url);

  if (!parsed.success) {
    url.searchParams.set('newsletter', 'error');
    return NextResponse.redirect(url);
  }

  const existing = await queryOne<{ id: string }>(
    'app_anon',
    'SELECT id FROM newsletter_subscribers WHERE email = $1',
    [parsed.data],
  );

  if (!existing) {
    await queryOne<{ id: string }>(
      'app_anon',
      `INSERT INTO newsletter_subscribers (email) VALUES ($1)
       ON CONFLICT (email) DO UPDATE SET unsubscribed_at = NULL
       RETURNING id`,
      [parsed.data],
    );
  }

  url.searchParams.set('newsletter', 'ok');
  return NextResponse.redirect(url);
}
