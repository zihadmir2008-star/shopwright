import Link from 'next/link';
import { listAllRuns, listWorkspaces } from '@/lib/platform';

export const metadata = { title: 'Operator admin', robots: { index: false, follow: false } };

/**
 * The operator console is a third surface, distinct from the customer console.
 * It reads across every workspace, which is exactly what the member role may
 * not do — that asymmetry is the point of the RLS model.
 */
export default async function AdminPage() {
  const [workspaces, runs] = await Promise.all([listWorkspaces(), listAllRuns()]);

  return (
    <section className="cs-container pt-12">
      <p className="cs-eyebrow">Operator console</p>
      <h1 className="cs-display mt-3">Workspaces and runs</h1>

      <h2 className="mt-10 text-lg text-[var(--color-ink)]">Workspaces</h2>
      <div className="cs-panel mt-4 overflow-x-auto">
        <table className="cs-table">
          <thead>
            <tr>
              <th>Workspace</th>
              <th>Plan</th>
              <th>Subscription</th>
            </tr>
          </thead>
          <tbody>
            {workspaces.map((workspace) => (
              <tr key={workspace.id}>
                <td>
                  <span className="text-[var(--color-ink)]">{workspace.name}</span>
                  <span className="mono ml-2 text-xs text-[var(--color-ink-muted)]">
                    {workspace.slug}
                  </span>
                </td>
                <td className="mono">{workspace.plan_code}</td>
                <td
                  className={
                    workspace.subscription_status === 'past_due'
                      ? 'text-[var(--color-warn)]'
                      : 'text-[var(--color-ink-body)]'
                  }
                >
                  {workspace.subscription_status}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mt-10 text-lg text-[var(--color-ink)]">All runs</h2>
      <div className="cs-panel mt-4 overflow-x-auto">
        <table className="cs-table">
          <thead>
            <tr>
              <th>Run</th>
              <th>Workspace</th>
              <th>Model</th>
              <th>Status</th>
              <th>Tokens</th>
            </tr>
          </thead>
          <tbody>
            {runs.map((run) => (
              <tr key={run.id}>
                <td className="mono">{run.id.slice(0, 8)}</td>
                <td className="mono text-xs">{run.workspace_id.slice(0, 8)}</td>
                <td className="mono">{run.model}</td>
                <td className="text-[var(--color-ink-body)]">{run.status}</td>
                <td className="mono">{run.input_tokens + run.output_tokens}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Link href="/" className="cs-button cs-button-ghost mt-10">
        Back to the product site
      </Link>
    </section>
  );
}
