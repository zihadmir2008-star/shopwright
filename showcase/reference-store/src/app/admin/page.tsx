import { notFound } from 'next/navigation';

import { signOutAdmin } from '@/app/admin/actions';
import { guardAdminPage } from '@/lib/admin/guard';
import { getAdminSession } from '@/lib/admin/session';
import { can, permissionsFor, ROLE_PERMISSIONS, ROLES } from '@/lib/admin/permissions';
import { listProducts } from '@/lib/catalogue';

export const metadata = {
  title: 'Back-office overview',
  description: 'What the staff of Aurelia Leatherworks can see and do.',
};

/**
 * The back-office overview.
 *
 * It answers two questions on one screen: what is in the catalogue, and what
 * each role is allowed to do. The matrix comes from the same module the
 * service layer uses, so the screen cannot drift from the rules.
 *
 * The screen asks for the catalogue permission on the server, in addition to
 * the guard in the layout. The layout admits staff; this page admits staff
 * who may read the catalogue.
 */
export default async function AdminPage() {
  const session = await getAdminSession();
  const decision = guardAdminPage(session, 'products.read');

  if (!decision.allowed) {
    notFound();
  }

  const products = listProducts();
  const published = products.filter((product) => product.priceMinor >= 0).length;

  return (
    <div className="space-y-10">
      <section aria-labelledby="overview-heading">
        <h1 id="overview-heading" className="font-heading text-2xl">
          Overview
        </h1>
        <dl className="mt-4 grid gap-4 sm:grid-cols-3">
          <div className="rounded-lg border border-black/10 bg-white p-5">
            <dt className="text-sm text-black/70">Products</dt>
            <dd className="mt-1 font-heading text-3xl">{products.length}</dd>
          </div>
          <div className="rounded-lg border border-black/10 bg-white p-5">
            <dt className="text-sm text-black/70">Priced products</dt>
            <dd className="mt-1 font-heading text-3xl">{published}</dd>
          </div>
          <div className="rounded-lg border border-black/10 bg-white p-5">
            <dt className="text-sm text-black/70">Roles</dt>
            <dd className="mt-1 font-heading text-3xl">{Object.keys(ROLE_PERMISSIONS).length}</dd>
          </div>
        </dl>
        <p className="mt-4 rounded-md border border-black/10 bg-white px-4 py-3 text-sm text-black/75">
          You are signed in as <span className="font-mono">{decision.role}</span>. Every screen in
          this area is served only after the server has checked that session against the permission
          matrix below.
        </p>
        <form action={signOutAdmin} className="mt-4">
          <button
            type="submit"
            className="inline-flex min-h-11 items-center rounded-md border border-black/20 px-4 text-sm hover:bg-black/5"
          >
            Sign out
          </button>
        </form>
      </section>

      <section aria-labelledby="matrix-heading">
        <h2 id="matrix-heading" className="font-heading text-xl">
          Who may do what
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">Permissions held by each role</caption>
            <thead>
              <tr className="border-b border-black/10">
                <th scope="col" className="py-2 pr-4 font-semibold">
                  Role
                </th>
                <th scope="col" className="py-2 pr-4 font-semibold">
                  Permissions
                </th>
                <th scope="col" className="py-2 font-semibold">
                  Orders
                </th>
              </tr>
            </thead>
            <tbody>
              {ROLES.map((role) => (
                <tr key={role} className="border-b border-black/5">
                  <th scope="row" className="py-3 pr-4 font-medium">
                    {role}
                  </th>
                  <td className="py-3 pr-4 text-black/75">
                    {permissionsFor(role).length > 0
                      ? permissionsFor(role).join(', ')
                      : 'No back-office access'}
                  </td>
                  <td className="py-3 text-black/75">
                    {can(role, 'orders.read') ? 'Can read orders' : 'Cannot read orders'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
