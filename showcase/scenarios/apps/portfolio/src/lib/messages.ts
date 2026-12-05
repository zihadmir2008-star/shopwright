import { rateLimit } from '@sc/app-core/rate-limit';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { query, withDb } from '@/db';

/**
 * The contact form is the only thing a visitor can write. It is validated on
 * the server, rate limited, and spam-filtered with a honeypot field.
 */

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'Tell us who you are.').max(80, 'That name is too long.'),
  email: z.string().trim().email('Enter a valid email address.').max(160),
  budget: z.string().trim().max(60).optional().default(''),
  message: z
    .string()
    .trim()
    .min(10, 'Add a little more detail so we can reply usefully.')
    .max(4000, 'That message is too long.'),
  // Honeypot: a real person never sees this field, so it must stay empty.
  company: z.string().max(200).optional().default(''),
});

export type ContactInput = z.infer<typeof contactSchema>;

export type ContactResult =
  | { ok: true; id: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

export async function submitContactMessage(input: unknown): Promise<ContactResult> {
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === 'string' && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { ok: false, error: 'Please check the highlighted fields.', fieldErrors };
  }

  const data = parsed.data;

  // Honeypot: answer as if it worked, store nothing. Telling a bot it was
  // detected only teaches it to retry differently.
  if (data.company.length > 0) {
    return { ok: true, id: '00000000-0000-4000-8000-000000000000' };
  }

  const limit = rateLimit(
    `pf:contact:${data.email.toLowerCase()}`,
    RATE_LIMIT_MAX,
    RATE_LIMIT_WINDOW_MS,
  );
  if (!limit.ok) {
    return {
      ok: false,
      error: `Too many messages from this address. Try again in ${limit.retryAfterSeconds} seconds.`,
    };
  }

  // A single-use token that binds this submission to this request. The public
  // role may insert a row carrying it and read that row back — and nothing else.
  const submissionToken = randomBytes(16).toString('hex');

  const rows = await query<{ id: string }>(
    'pf_anon',
    `INSERT INTO pf_contact_messages (name, email, budget, message, submission_token)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [data.name, data.email, data.budget || null, data.message, submissionToken],
    { sessionKey: submissionToken },
  );

  return { ok: true, id: rows[0].id };
}

export type ContactMessage = {
  id: string;
  name: string;
  email: string;
  budget: string | null;
  message: string;
  status: 'new' | 'read' | 'archived';
  created_at: string;
};

export async function listContactMessages(): Promise<ContactMessage[]> {
  return query<ContactMessage>(
    'pf_staff',
    `SELECT id, name, email, budget, message, status, created_at
     FROM pf_contact_messages
     ORDER BY created_at DESC`,
    [],
    { appRole: 'pf_staff' },
  );
}

export async function markMessageRead(id: string): Promise<boolean> {
  return withDb(
    'pf_staff',
    async (client) => {
      const result = await client.query(
        `UPDATE pf_contact_messages SET status = 'read' WHERE id = $1 RETURNING id`,
        [id],
      );
      return (result.rowCount ?? 0) > 0;
    },
    { appRole: 'pf_staff' },
  );
}
