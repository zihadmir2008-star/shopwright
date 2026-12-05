import { rateLimit } from '@sc/app-core/rate-limit';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { query, queryOne, withDb } from '@/db';

/**
 * Viewing requests — the conversion action.
 *
 * A real estate platform does not sell stock. It collects a lead: who wants to
 * see a property, when, and how to reach them. The lead belongs to the agent
 * who holds the listing, and row level security makes sure nobody else can
 * read it.
 */

export const viewingSchema = z.object({
  propertyId: z.string().uuid('That property could not be found.'),
  name: z.string().trim().min(2, 'Tell us your name.').max(80),
  email: z.string().trim().email('Enter a valid email address.').max(160),
  phone: z.string().trim().min(5, 'A phone number lets the agent reach you.').max(40),
  requestedDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date in the YYYY-MM-DD format.'),
  message: z.string().trim().max(1000).optional().default(''),
});

export type ViewingInput = z.infer<typeof viewingSchema>;

export type Viewing = {
  id: string;
  property_id: string;
  agent_id: string;
  name: string;
  email: string;
  phone: string;
  requested_date: string;
  message: string;
  status: 'requested' | 'confirmed' | 'completed' | 'cancelled';
  created_at: string;
};

export type ViewingResult =
  | { ok: true; id: string }
  | {
      ok: false;
      error: string;
      code: 'invalid' | 'not_found' | 'rate_limited';
      fieldErrors?: Record<string, string>;
    };

const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 30 * 60 * 1000;

export async function requestViewing(input: unknown): Promise<ViewingResult> {
  const parsed = viewingSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === 'string' && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { ok: false, code: 'invalid', error: 'Please check the highlighted fields.', fieldErrors };
  }

  const data = parsed.data;

  const limit = rateLimit(
    `re:viewing:${data.email.toLowerCase()}`,
    RATE_LIMIT_MAX,
    RATE_LIMIT_WINDOW_MS,
  );
  if (!limit.ok) {
    return {
      ok: false,
      code: 'rate_limited',
      error: `You have already sent several requests. Try again in ${limit.retryAfterSeconds} seconds.`,
    };
  }

  // The property is read as the public role, so an unpublished or expired
  // listing cannot be used to collect a lead — it simply does not resolve.
  const property = await queryOne<{ id: string; agent_id: string }>(
    're_anon',
    'SELECT id, agent_id FROM re_properties WHERE id = $1',
    [data.propertyId],
  );
  if (!property) {
    return {
      ok: false,
      code: 'not_found',
      error: 'That property is no longer available.',
    };
  }

  // A single-use token binds this lead to this request. The public role may
  // insert a row carrying it and read that row back — and nothing else.
  const submissionToken = randomBytes(16).toString('hex');

  const rows = await query<{ id: string }>(
    're_anon',
    `INSERT INTO re_viewings
       (property_id, agent_id, name, email, phone, requested_date, message, status,
        submission_token)
     VALUES ($1, $2, $3, $4, $5, $6::date, $7, 'requested', $8)
     RETURNING id`,
    [
      property.id,
      property.agent_id,
      data.name,
      data.email,
      data.phone,
      data.requestedDate,
      data.message,
      submissionToken,
    ],
    { sessionKey: submissionToken },
  );

  return { ok: true, id: rows[0].id };
}

/* -- agent and staff surfaces ----------------------------------------------- */

export async function listAgentViewings(agentId: string): Promise<
  (Viewing & { property_title: string; property_slug: string })[]
> {
  return query(
    're_agent',
    // The dates are cast to text in SQL: a Postgres `date` arrives as a JavaScript
    // Date, and React cannot render one — it throws "Objects are not valid as a
    // React child" and the dashboard returns 500.
    `SELECT v.id, v.property_id, v.agent_id, v.name, v.email, v.phone,
            v.requested_date::text AS requested_date,
            v.message, v.status, v.created_at::text AS created_at,
            p.title AS property_title, p.slug AS property_slug
     FROM re_viewings v
     JOIN re_properties p ON p.id = v.property_id
     WHERE v.agent_id = app.current_user_id()
     ORDER BY v.created_at DESC`,
    [],
    { userId: agentId, appRole: 're_agent' },
  );
}

export async function listAllViewings(): Promise<
  (Viewing & { property_title: string; agent_name: string })[]
> {
  return query(
    're_staff',
    `SELECT v.id, v.property_id, v.agent_id, v.name, v.email, v.phone,
            v.requested_date::text AS requested_date,
            v.message, v.status, v.created_at::text AS created_at,
            p.title AS property_title, a.display_name AS agent_name
     FROM re_viewings v
     JOIN re_properties p ON p.id = v.property_id
     JOIN re_agents a ON a.id = v.agent_id
     ORDER BY v.created_at DESC`,
    [],
    { appRole: 're_staff' },
  );
}

export async function updateViewingStatus(
  agentId: string,
  viewingId: string,
  status: Viewing['status'],
): Promise<{ ok: true } | { ok: false; error: string }> {
  return withDb(
    're_agent',
    async (client) => {
      const result = await client.query(
        `UPDATE re_viewings SET status = $3
         WHERE id = $1 AND agent_id = app.current_user_id()
         RETURNING id`,
        [viewingId, null, status],
      );
      if (result.rowCount === 0) {
        return { ok: false as const, error: 'That lead is not in your book.' };
      }
      return { ok: true as const };
    },
    { userId: agentId, appRole: 're_agent' },
  );
}

/* -- saved searches ---------------------------------------------------------- */

export const savedSearchSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').max(160),
  filters: z.record(z.string(), z.union([z.string(), z.number()])).default({}),
});

export async function saveSearch(input: unknown): Promise<
  { ok: true; id: string } | { ok: false; error: string; fieldErrors?: Record<string, string> }
> {
  const parsed = savedSearchSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === 'string' && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { ok: false, error: 'Please check the highlighted fields.', fieldErrors };
  }

  // A single-use token binds this saved search to this request.
  const submissionToken = randomBytes(16).toString('hex');

  const rows = await query<{ id: string }>(
    're_anon',
    `INSERT INTO re_saved_searches (visitor_email, criteria, submission_token)
     VALUES ($1, $2::jsonb, $3)
     RETURNING id`,
    [parsed.data.email, JSON.stringify(parsed.data.filters), submissionToken],
    { sessionKey: submissionToken },
  );

  return { ok: true, id: rows[0].id };
}
