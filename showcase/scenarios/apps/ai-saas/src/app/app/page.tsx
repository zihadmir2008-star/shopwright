import Link from 'next/link';
import { currentMember } from '@/lib/session';
import { listRuns, resolveEntitlement } from '@/lib/platform';
import { RunForm } from '@/components/RunForm';

export const metadata = { title: 'Console', robots: { index: false, follow: false } };

export default async function ConsolePage() {
  const member = await currentMember();

  if (!member) {
    return (
      <section className="cs-container pt-20">
        <p className="cs-eyebrow">Console</p>
        <h1 className="cs-display mt-4">Sign in to your workspace</h1>
        <p className="mt-4 max-w-lg text-[var(--color-ink-body)]">
          The console is behind a session. A seeded member of the Northwind Labs workspace is
          available for the acceptance run.
        </p>
        <Link href="/sign-in" className="cs-button mt-7">
          Sign in
        </Link>
      </section>
    );
  }

  const [entitlement, runs] = await Promise.all([resolveEntitlement(member.id), listRuns(member.id, 8)]);
  const usedPercent = entitlement.includedTokens
    ? Math.min(100, Math.round((entitlement.usedTokens / entitlement.includedTokens) * 100))
    : 0;

  return (
    <section className="cs-container pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="cs-eyebrow">Workspace console</p>
          <h1 className="cs-display mt-3">{member.display_name}</h1>
        </div>
        <span className="cs-badge cs-badge-accent">{entitlement.planName}</span>
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-4">
        <div className="cs-panel p-5">
          <p className="cs-eyebrow">Tokens used</p>
          <p className="cs-stat mt-2">{entitlement.usedTokens.toLocaleString()}</p>
          <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
            of {entitlement.includedTokens.toLocaleString()} included
          </p>
        </div>
        <div className="cs-panel p-5">
          <p className="cs-eyebrow">Remaining</p>
          <p className="cs-stat mt-2">{entitlement.remainingTokens.toLocaleString()}</p>
          <p className="mt-1 text-xs text-[var(--color-ink-muted)]">resets each period</p>
        </div>
        <div className="cs-panel p-5">
          <p className="cs-eyebrow">Subscription</p>
          <p className="cs-stat mt-2 text-base">{entitlement.subscriptionStatus}</p>
          <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
            a failed payment falls back to the free allowance
          </p>
        </div>
        <div className="cs-panel p-5">
          <p className="cs-eyebrow">Allowance used</p>
          <p className="cs-stat mt-2">{usedPercent}%</p>
          <div className="mt-2 h-1.5 rounded-full bg-[var(--color-surface-sunken)]">
            <div
              className="h-1.5 rounded-full bg-[var(--color-accent)]"
              style={{ width: `${usedPercent}%` }}
            />
          </div>
        </div>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <div className="cs-panel p-5">
            <p className="cs-eyebrow">New run</p>
            <div className="mt-4">
              <RunForm />
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="cs-panel">
            <div className="flex items-center justify-between border-b border-[var(--color-line)] px-5 py-4">
              <p className="cs-eyebrow">Recent runs</p>
              <Link href="/app/runs" className="text-xs text-[var(--color-accent)]">
                All runs
              </Link>
            </div>
            {runs.length === 0 ? (
              <p className="px-5 py-8 text-sm text-[var(--color-ink-muted)]">
                No runs yet. The first one is the interesting one.
              </p>
            ) : (
              <table className="cs-table">
                <thead>
                  <tr>
                    <th>Model</th>
                    <th>Status</th>
                    <th>Tokens</th>
                    <th>Cost</th>
                    <th>Latency</th>
                  </tr>
                </thead>
                <tbody>
                  {runs.map((run) => (
                    <tr key={run.id}>
                      <td>
                        <Link href={`/app/runs/${run.id}`} className="mono text-[var(--color-ink)]">
                          {run.model}
                        </Link>
                      </td>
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
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
