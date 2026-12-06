import Link from 'next/link';
import { notFound } from 'next/navigation';

import { guardAdminPage } from '@/lib/admin/guard';
import { getAdminSession } from '@/lib/admin/session';

export const metadata = {
  title: 'Back-office',
  description: 'The staff area of Aurelia Leatherworks.',
};

/**
 * The back-office shell.
 *
 * It is a separate application inside the same project: its own chrome, its
 * own navigation, and its own idea of who is allowed to see what.
 *
 * This layout is the one door into the back-office. It resolves the session
 * on the server and refuses anyone who is not staff before a single child
 * is rendered. A caller who is not admitted gets the same answer as a
 * caller who guessed a page that does not exist: the back-office does not
 * confirm its own existence to someone it has not admitted.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getAdminSession();
  const decision = guardAdminPage(session, 'admin.access');

  if (!decision.allowed) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/10 pb-4">
        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-black/60">Back-office</p>
          <p className="font-heading text-xl">Aurelia Leatherworks</p>
        </div>
        <nav aria-label="Back-office">
          <ul className="flex flex-wrap items-center gap-1 text-sm">
            <li>
              <Link
                href="/admin"
                className="inline-flex min-h-11 items-center rounded-md px-3 underline-offset-4 hover:underline"
              >
                Overview
              </Link>
            </li>
            <li>
              <Link
                href="/shop"
                className="inline-flex min-h-11 items-center rounded-md px-3 underline-offset-4 hover:underline"
              >
                View the store
              </Link>
            </li>
          </ul>
        </nav>
      </div>
      <div className="py-8">{children}</div>
    </div>
  );
}
