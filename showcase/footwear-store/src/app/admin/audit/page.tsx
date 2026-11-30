import type { Metadata } from 'next';
import { requireStaff, dbContextFor } from '@/lib/auth';
import { query } from '@/db/client';

export const metadata: Metadata = { title: 'Audit log' };

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireStaff('audit.read');
  const { role, ctx } = dbContextFor(session);
  const params = await searchParams;
  const entity = typeof params.entity === 'string' ? params.entity : '';

  const entries = await query<{
    id: string;
    action: string;
    entityType: string;
    entityId: string | null;
    actorEmail: string | null;
    afterState: unknown;
    createdAt: string;
  }>(
    role,
    `SELECT id, action, entity_type AS "entityType", entity_id AS "entityId",
            actor_email AS "actorEmail", after_state AS "afterState",
            to_char(created_at, 'YYYY-MM-DD HH24:MI:SS') AS "createdAt"
       FROM audit_logs
      WHERE ($1 = '' OR entity_type = $1)
      ORDER BY created_at DESC LIMIT 200`,
    [entity],
    ctx,
  );

  const types = [...new Set(entries.map((e) => e.entityType))].sort();

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">Audit log</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {entries.length} entr{entries.length === 1 ? 'y' : 'ies'} · every admin mutation is
            recorded
          </p>
        </div>
        <form method="get" className="flex gap-2">
          <label htmlFor="entity" className="sr-only">
            Filter by entity type
          </label>
          <select id="entity" name="entity" defaultValue={entity} className="field-input">
            <option value="">All entity types</option>
            {types.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <button type="submit" className="btn btn-secondary">
            Filter
          </button>
        </form>
      </header>

      <div className="overflow-x-auto rounded-2xl border border-line bg-surface-raised">
        <table className="w-full min-w-[760px] text-left text-sm">
          <caption className="sr-only">Audit log entries</caption>
          <thead className="border-b border-line bg-surface-sunken">
            <tr>
              {['When', 'Action', 'Entity', 'Actor', 'Details'].map((h) => (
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
            {entries.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-ink-muted">
                  Nothing recorded yet.
                </td>
              </tr>
            )}
            {entries.map((entry) => (
              <tr key={entry.id} className="border-b border-line last:border-0 align-top">
                <td className="whitespace-nowrap px-4 py-3 text-xs text-ink-muted">
                  {entry.createdAt}
                </td>
                <td className="px-4 py-3">
                  <span className="font-mono text-xs font-bold text-ink">{entry.action}</span>
                </td>
                <td className="px-4 py-3 text-xs capitalize text-ink-body">
                  {entry.entityType}
                  {entry.entityId && (
                    <span className="block font-mono text-[10px] text-ink-muted">
                      {entry.entityId.slice(0, 8)}…
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-ink-body">{entry.actorEmail ?? 'system'}</td>
                <td className="px-4 py-3">
                  <code className="block max-w-sm truncate text-[10px] text-ink-muted">
                    {JSON.stringify(entry.afterState ?? {})}
                  </code>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
