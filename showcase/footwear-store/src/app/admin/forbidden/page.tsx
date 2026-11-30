import type { Metadata } from 'next';
import Link from 'next/link';
import { requireStaff } from '@/lib/auth';

export const metadata: Metadata = { title: 'Access denied' };

export default async function AdminForbiddenPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireStaff();
  const params = await searchParams;
  const permission =
    typeof params.permission === 'string' ? params.permission : 'this area';

  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-danger">Access denied</p>
      <h1 className="mt-3">You do not have access to this area</h1>
      <p className="mt-3 text-sm leading-relaxed text-ink-body">
        Your role does not include the <span className="font-mono">{permission}</span> permission.
        The request was refused on the server — this page is not a warning, it is the result.
      </p>
      <p className="mt-4 text-xs text-ink-muted">
        Signed in as {session.email} ({session.roles.join(', ')})
      </p>
      <div className="mt-8 flex justify-center gap-3">
        <Link href="/admin" className="btn btn-primary">
          Back to the dashboard
        </Link>
        <Link href="/" className="btn btn-secondary">
          Storefront
        </Link>
      </div>
    </div>
  );
}
