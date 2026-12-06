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
 */
export default function AdminPage() {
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
          Staff sign-in is not connected yet. Until it is, this overview is readable by anyone who
          has the address. The next step is a session that resolves a role from the{' '}
          <span className="font-mono">user_roles</span> table before any of these screens is served.
        </p>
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
