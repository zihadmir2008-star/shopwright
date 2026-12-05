import Link from 'next/link';
import { notFound } from 'next/navigation';
import { currentMember } from '@/lib/session';
import { getRun } from '@/lib/platform';
import { AI_ADAPTER_LABEL } from '@/lib/ai-adapter';

export const metadata = { title: 'Run inspector', robots: { index: false, follow: false } };

export default async function RunInspectorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const member = await currentMember();
  if (!member) notFound();

  const { id } = await params;
  const run = await getRun(member.id, id);
  if (!run) notFound();

  return (
    <section className="cs-container pt-12">
      <Link href="/app/runs" className="text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]">
        ← All runs
      </Link>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="cs-display mono text-2xl">{run.id}</h1>
        <span
          className={
            run.status === 'succeeded'
              ? 'cs-badge cs-badge-accent'
              : 'cs-badge border-[var(--color-warn)] text-[var(--color-warn)]'
          }
        >
          {run.status}
        </span>
      </div>

      {/* The run inspector is the product's signature device: inputs, model,
          tokens, cost and output in one panel, appearing everywhere. */}
      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <div className="cs-panel p-5">
            <p className="cs-eyebrow">Run</p>
            <dl className="cs-kv mt-4">
              <dt>Model</dt>
              <dd>{run.model}</dd>
              <dt>Input tokens</dt>
              <dd>{run.input_tokens}</dd>
              <dt>Output tokens</dt>
              <dd>{run.output_tokens}</dd>
              <dt>Cost</dt>
              <dd>{(run.cost_micros / 1_000_000).toFixed(4)} USD</dd>
              <dt>Latency</dt>
              <dd>{run.latency_ms} ms</dd>
              <dt>Created</dt>
              <dd>{new Date(run.created_at).toISOString().slice(0, 19).replace('T', ' ')}</dd>
            </dl>
            <p className="mt-5 border-t border-[var(--color-line)] pt-4 text-xs text-[var(--color-ink-muted)]">
              {AI_ADAPTER_LABEL}
            </p>
          </div>
        </div>

        <div className="lg:col-span-8 grid gap-6">
          <div className="cs-panel p-5">
            <p className="cs-eyebrow">Prompt</p>
            <p className="mt-3 whitespace-pre-wrap text-sm text-[var(--color-ink-body)]">
              {run.prompt}
            </p>
          </div>
          <div className="cs-panel p-5">
            <p className="cs-eyebrow">Output</p>
            {run.output ? (
              <p className="mono mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[var(--color-ink)]">
                {run.output}
              </p>
            ) : (
              <p className="mt-3 text-sm text-[var(--color-warn)]">
                No output — this run was refused before the adapter was called, so nothing was
                metered.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
