import Link from 'next/link';
import { currentMember } from '@/lib/session';
import { listApiKeys } from '@/lib/auth';
import { KeyManager } from '@/components/KeyManager';

export const metadata = { title: 'API keys', robots: { index: false, follow: false } };

export default async function ApiKeysPage() {
  const member = await currentMember();
  if (!member) {
    return (
      <section className="cs-container pt-16">
        <h1 className="cs-display">Sign in to manage keys</h1>
        <Link href="/sign-in" className="cs-button mt-6">
          Sign in
        </Link>
      </section>
    );
  }

  const keys = await listApiKeys(member.id);

  return (
    <section className="cs-container pt-12">
      <p className="cs-eyebrow">Settings · API keys</p>
      <h1 className="cs-display mt-3">API keys</h1>
      <p className="mt-3 max-w-2xl text-sm text-[var(--color-ink-muted)]">
        A secret is shown exactly once, at creation. Only its SHA-256 hash is stored, so a database
        dump yields nothing usable. Revoking a key takes effect on the next request.
      </p>

      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <div className="cs-panel p-5">
            <p className="cs-eyebrow">Issue a key</p>
            <div className="mt-4">
              <KeyManager keys={keys} />
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="cs-panel p-5">
            <p className="cs-eyebrow">How keys behave</p>
            <ul className="mt-3 grid gap-2 text-sm text-[var(--color-ink-muted)]">
              <li>The secret is returned once, at creation, and never again.</li>
              <li>Only a SHA-256 hash is stored, so a dump yields nothing usable.</li>
              <li>Revoking a key takes effect on the next request.</li>
              <li>Keys are scoped to one workspace and cannot read another.</li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
