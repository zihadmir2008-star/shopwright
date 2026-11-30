export function CairnMark({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      role="img"
      aria-label="CAIRN and Co."
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* A cairn: three balanced stones. */}
      <path d="M24 4c4.4 0 8 3.4 8 7.6 0 2.9-1.6 5.4-4 6.6 4.4.9 7.6 4.6 7.6 9 0 5-4.1 9-9.1 9H16.5c-5 0-9.1-4-9.1-9 0-4.4 3.2-8.1 7.6-9-2.4-1.2-4-3.7-4-6.6C11 7.4 14.6 4 19 4h5Z" fill="currentColor" />
      <path d="M8 41h32" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <path d="M17 14.5h14M14.5 27.5h19" stroke="var(--color-surface)" strokeWidth="2.2" strokeLinecap="round" opacity="0.55" />
    </svg>
  );
}

export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`font-display text-xl font-bold tracking-[0.18em] text-ink ${className}`}>
      CAIRN<span className="text-accent">&amp;</span>CO.
    </span>
  );
}
