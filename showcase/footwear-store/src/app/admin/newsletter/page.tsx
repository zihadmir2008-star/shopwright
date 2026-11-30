import type { Metadata } from 'next';
import { requireStaff, dbContextFor } from '@/lib/auth';
import { query } from '@/db/client';

export const metadata: Metadata = { title: 'Newsletter' };

export default async function AdminNewsletterPage() {
  const session = await requireStaff('marketing.write');
  const { role, ctx } = dbContextFor(session);

  const subscribers = await query<{
    id: string;
    email: string;
    createdAt: string;
    unsubscribedAt: string | null;
  }>(
    role,
    `SELECT id, email, to_char(created_at, 'YYYY-MM-DD') AS "createdAt",
            to_char(unsubscribed_at, 'YYYY-MM-DD') AS "unsubscribedAt"
       FROM newsletter_subscribers ORDER BY created_at DESC LIMIT 500`,
    [],
    ctx,
  );

  const active = subscribers.filter((s) => !s.unsubscribedAt).length;

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-ink">Newsletter</h1>
        <p className="mt-1 text-sm text-ink-muted">
          {subscribers.length} subscriber{subscribers.length === 1 ? '' : 's'} · {active} active
        </p>
      </header>

      <div className="overflow-x-auto rounded-2xl border border-line bg-surface-raised">
        <table className="w-full min-w-[520px] text-left text-sm">
          <caption className="sr-only">Newsletter subscribers</caption>
          <thead className="border-b border-line bg-surface-sunken">
            <tr>
              {['Email', 'Subscribed', 'Status'].map((h) => (
                <th
                  key={h}
                  scope="col"
                  className="px-4 py-3 text-[11px] font-bold uppercase tracking-[0.12em] text-ink-muted"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {subscribers.length === 0 && (
              <tr>
                <td colSpan={3} className="px-4 py-10 text-center text-ink-muted">
                  No subscribers yet.
                </td>
              </tr>
            )}
            {subscribers.map((subscriber) => (
              <tr key={subscriber.id} className="border-b border-line last:border-0">
                <td className="px-4 py-3 font-mono text-xs text-ink-body">{subscriber.email}</td>
                <td className="px-4 py-3 text-ink-body">{subscriber.createdAt}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-pill px-2.5 py-0.5 text-xs font-bold ${
                      subscriber.unsubscribedAt
                        ? 'bg-surface-sunken text-ink-muted'
                        : 'bg-success-soft text-success'
                    }`}
                  >
                    {subscriber.unsubscribedAt ? 'unsubscribed' : 'active'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="mt-6 rounded-2xl border border-line bg-surface-raised p-6">
        <h2 className="font-display text-base font-bold text-ink">Export</h2>
        <p className="mt-1.5 text-sm text-ink-body">
          Copy the active addresses into your mailing tool, or download them from the table above.
        </p>
        <pre className="mt-3 max-h-56 overflow-auto rounded-xl bg-surface-sunken p-4 text-xs text-ink-body">
          {subscribers
            .filter((s) => !s.unsubscribedAt)
            .map((s) => s.email)
            .join('\n') || 'No active subscribers.'}
        </pre>
      </section>
    </div>
  );
}
