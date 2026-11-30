'use server';

import { z } from 'zod';
import { queryOne } from '@/db/client';

export type ContactState = {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string>;
};

const schema = z.object({
  name: z.string().trim().min(1, 'Tell us your name.').max(120),
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  subject: z.string().trim().min(3, 'Give the message a subject.').max(160),
  message: z.string().trim().min(10, 'Please add a little more detail.').max(5000),
});

export async function submitContactAction(
  _prev: ContactState,
  formData: FormData,
): Promise<ContactState> {
  const parsed = schema.safeParse({
    name: formData.get('name'),
    email: formData.get('email'),
    subject: formData.get('subject'),
    message: formData.get('message'),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'form');
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { ok: false, message: 'Please correct the highlighted fields.', fieldErrors };
  }

  const data = parsed.data;

  await queryOne<{ id: string }>(
    'app_anon',
    `INSERT INTO contact_submissions (name, email, subject, message)
     VALUES ($1,$2,$3,$4) RETURNING id`,
    [data.name, data.email, data.subject, data.message],
  );

  return {
    ok: true,
    message: 'Thank you — your message is with the workshop. We reply within two working days.',
  };
}
