import { SignInForm } from '@/components/SignInForm';

export const metadata = { title: 'Sign in', robots: { index: false, follow: false } };

export default function SignInPage() {
  return (
    <section className="cs-container pt-20">
      <div className="max-w-sm">
        <p className="cs-eyebrow">Console</p>
        <h1 className="cs-display mt-3">Sign in</h1>
        <p className="mt-4 text-sm text-[var(--color-ink-muted)]">
          A seeded member is available for the acceptance run:
          <span className="mono ml-1 text-[var(--color-ink-body)]">owner@northwind.test</span> /
          <span className="mono ml-1 text-[var(--color-ink-body)]">DevOwner!2026</span>
        </p>
        <div className="cs-panel mt-7 p-5">
          <SignInForm />
        </div>
      </div>
    </section>
  );
}
