import Link from 'next/link';
import { currentMember } from '@/lib/session';
import { listRuns } from '@/lib/platform';

export const metadata = { title: 'Runs', robots: { index: false, follow: false } };

export default async function RunsPage() {
  const member = await currentMember();
  if (!member) {
    return (
      <section className="cs-container pt-16">
        <h1 className="cs-display">Sign in to see your runs</h1>
        <Link href="/sign-in" className="cs-button mt-6">
          Sign in
        </Link>
      </section>
    );
  }

  const runs = await listRuns(member.id, 100);

  return (
    <section className="cs-container pt-12">
      <p className="cs-eyebrow">Runs</p>
      <h1 className="cs-display mt-3">Run history</h1>

      {runs.length === 0 ? (
        <p className="mt-8 text-[var(--color-ink-muted)]">No runs recorded for this workspace.</p>
      ) : (
        <div className="cs-panel mt-8 overflow-x-auto">
          <table className="cs-table">
            <thead>
              <tr>
                <th>Run</th>
                <th>Model</th>
                <th>Status</th>
                <th>Tokens</th>
                <th>Cost (USD)</th>
                <th>Latency</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((run) => (
                <tr key={run.id}>
                  <td>
                    <Link href={`/app/runs/${run.id}`} className="mono text-[var(--color-accent)]">
                      {run.id.slice(0, 8)}
                    </Link>
                  </td>
                  <td className="mono">{run.model}</td>
                  <td
                    className={
                      run.status === 'succeeded'
                        ? 'text-[var(--color-accent)]'
                        : run.status === 'rejected'
                          ? 'text-[var(--color-warn)]'
                          : 'text-[var(--color-danger)]'
                    }
                  >
                    {run.status}
                  </td>
                  <td className="mono">{run.input_tokens + run.output_tokens}</td>
                  <td className="mono">{(run.cost_micros / 1_000_000).toFixed(4)}</td>
                  <td className="mono">{run.latency_ms} ms</td>
                  <td className="mono text-[var(--color-ink-muted)]">
                    {new Date(run.created_at).toISOString().slice(0, 16).replace('T', ' ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
