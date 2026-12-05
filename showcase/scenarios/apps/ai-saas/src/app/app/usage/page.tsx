import Link from 'next/link';
import { currentMember } from '@/lib/session';
import { listUsage, resolveEntitlement } from '@/lib/platform';

export const metadata = { title: 'Usage', robots: { index: false, follow: false } };

export default async function UsagePage() {
  const member = await currentMember();
  if (!member) {
    return (
      <section className="cs-container pt-16">
        <h1 className="cs-display">Sign in to see usage</h1>
        <Link href="/sign-in" className="cs-button mt-6">
          Sign in
        </Link>
      </section>
    );
  }

  const [usage, entitlement] = await Promise.all([listUsage(member.id), resolveEntitlement(member.id)]);
  const totalTokens = usage.reduce((sum, row) => sum + row.tokens, 0);
  const totalCost = usage.reduce((sum, row) => sum + row.cost_micros, 0);

  return (
    <section className="cs-container pt-12">
      <p className="cs-eyebrow">Usage</p>
      <h1 className="cs-display mt-3">Metered usage</h1>
      <p className="mt-3 max-w-2xl text-sm text-[var(--color-ink-muted)]">
        Every row is a usage record written by the server from what the adapter actually did. A
        client-reported token count would be a billing bug, so the client never sends one.
      </p>

      <div className="mt-8 grid gap-4 md:grid-cols-3">
        <div className="cs-panel p-5">
          <p className="cs-eyebrow">Tokens, this period</p>
          <p className="cs-stat mt-2">{totalTokens.toLocaleString()}</p>
        </div>
        <div className="cs-panel p-5">
          <p className="cs-eyebrow">Cost, this period</p>
          <p className="cs-stat mt-2">{(totalCost / 1_000_000).toFixed(4)}</p>
        </div>
        <div className="cs-panel p-5">
          <p className="cs-eyebrow">Allowance</p>
          <p className="cs-stat mt-2 text-base">{entitlement.planName}</p>
          <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
            {entitlement.remainingTokens.toLocaleString()} tokens remaining
          </p>
        </div>
      </div>

      <div className="cs-panel mt-8 overflow-x-auto">
        <table className="cs-table">
          <thead>
            <tr>
              <th>Run</th>
              <th>Period</th>
              <th>Tokens</th>
              <th>Cost (USD)</th>
              <th>Recorded</th>
            </tr>
          </thead>
          <tbody>
            {usage.length === 0 ? (
              <tr>
                <td colSpan={5} className="text-[var(--color-ink-muted)]">
                  No usage recorded yet.
                </td>
              </tr>
            ) : (
              usage.map((row) => (
                <tr key={row.id}>
                  <td className="mono">
                    {row.run_id ? (
                      <Link href={`/app/runs/${row.run_id}`} className="text-[var(--color-accent)]">
                        {row.run_id.slice(0, 8)}
                      </Link>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="mono">{row.period}</td>
                  <td className="mono">{row.tokens}</td>
                  <td className="mono">{(row.cost_micros / 1_000_000).toFixed(4)}</td>
                  <td className="mono text-[var(--color-ink-muted)]">
                    {new Date(row.created_at).toISOString().slice(0, 16).replace('T', ' ')}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
