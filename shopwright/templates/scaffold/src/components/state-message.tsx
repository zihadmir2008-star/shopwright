import type { ReactNode } from 'react';

/**
 * One component for the three states a panel can be in.
 *
 * Loading, empty and error all look the same: the same frame, the same
 * spacing, the same icon weight. That is what makes a loading state feel
 * like the state it is replacing rather than a different page.
 */

export type StateMessageTone = 'loading' | 'empty' | 'error';

export type StateMessageProps = {
  tone: StateMessageTone;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
};

function ToneIcon({ tone }: { tone: StateMessageTone }) {
  if (tone === 'loading') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-8 w-8 animate-spin"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
      >
        <circle cx="12" cy="12" r="9" opacity="0.25" />
        <path d="M21 12a9 9 0 0 0-9-9" strokeLinecap="round" />
      </svg>
    );
  }
  if (tone === 'error') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-8 w-8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
      >
        <path d="M12 4 2.5 20h19L12 4Z" strokeLinejoin="round" />
        <path d="M12 10v4" strokeLinecap="round" />
        <path d="M12 17h.01" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-8 w-8"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <rect x="3.5" y="7.5" width="17" height="12" rx="2" />
      <path d="M3.5 11h17" />
      <path d="M8 7.5V5.5A1.5 1.5 0 0 1 9.5 4h5A1.5 1.5 0 0 1 16 5.5v2" strokeLinecap="round" />
    </svg>
  );
}

export function StateMessage({ tone, title, description, action, className }: StateMessageProps) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
      aria-busy={tone === 'loading'}
      className={[
        'flex flex-col items-center gap-2 rounded-lg border border-black/10 bg-white px-6 py-12 text-center',
        className ?? '',
      ].join(' ')}
    >
      <span className="text-black/60">
        <ToneIcon tone={tone} />
      </span>
      <p className="font-heading text-lg">{title}</p>
      <p className="max-w-prose text-sm text-black/70">{description}</p>
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}
