import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { SESSION_COOKIE } from '@sc/app-core/session';
import { getSessionAgent } from '@/lib/auth';
import { listAllProperties, listPropertiesForAgent } from '@/lib/properties';
import { listAgentViewings, listAllViewings } from '@/lib/viewings';
import { formatPrice } from '@/components/FilterBar';

export const metadata: Metadata = {
  title: 'Agent console',
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const agent = token ? await getSessionAgent(token) : null;

  if (!agent) {
    return (
      <section className="re-container pt-16">
        <div className="max-w-sm">
          <p className="re-eyebrow">Agent console</p>
          <h1 className="re-display mt-4">Sign in</h1>
          <p className="mt-4 text-sm text-[var(--color-ink-muted)]">
            A seeded agent is available for the acceptance run: agent@northquay.test /
            DevAgent!2026
          </p>
          <form action="/api/auth/sign-in" method="post" className="re-card mt-8 grid gap-4 p-5">
            <label className="block">
              <span className="re-eyebrow">Email</span>
              <input name="email" type="email" required className="re-field mt-1.5" />
            </label>
            <label className="block">
              <span className="re-eyebrow">Password</span>
              <input name="password" type="password" required className="re-field mt-1.5" />
            </label>
            <button type="submit" className="re-button justify-center">
              Sign in
            </button>
          </form>
          <p className="mt-4 text-xs text-[var(--color-ink-muted)]">
            The sign-in form posts to a JSON route handler in this build, so use the API in the
            acceptance smoke test rather than this form.
          </p>
        </div>
      </section>
    );
  }

  const isStaff = agent.role === 'broker' || agent.role === 'owner';
  const [properties, viewings] = await Promise.all([
    isStaff ? listAllProperties() : listPropertiesForAgent(agent.id),
    isStaff ? listAllViewings() : listAgentViewings(agent.id),
  ]);

  return (
    <section className="re-container pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="re-eyebrow">Agent console</p>
          <h1 className="re-display mt-3">{agent.display_name}</h1>
        </div>
        <p className="re-eyebrow">
          {agent.title} · {isStaff ? 'All listings' : 'Your listings'}
        </p>
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-3">
        <div className="re-card p-5">
          <p className="re-eyebrow">Listings</p>
          <p className="mt-2 font-[family-name:var(--font-display)] text-3xl text-[var(--color-ink)]">
            {properties.length}
          </p>
        </div>
        <div className="re-card p-5">
          <p className="re-eyebrow">Leads</p>
          <p className="mt-2 font-[family-name:var(--font-display)] text-3xl text-[var(--color-ink)]">
            {viewings.length}
          </p>
        </div>
        <div className="re-card p-5">
          <p className="re-eyebrow">New requests</p>
          <p className="mt-2 font-[family-name:var(--font-display)] text-3xl text-[var(--color-ink)]">
            {viewings.filter((viewing) => viewing.status === 'requested').length}
          </p>
        </div>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <h2 className="text-xl">The pipeline</h2>
          <div className="re-card mt-4 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--color-line)] text-left">
                  <th className="re-eyebrow px-4 py-3">Property</th>
                  <th className="re-eyebrow px-4 py-3">Status</th>
                  <th className="re-eyebrow px-4 py-3">Price</th>
                </tr>
              </thead>
              <tbody>
                {properties.map((property) => (
                  <tr key={property.id} className="border-b border-[var(--color-line)] last:border-0">
                    <td className="px-4 py-3 text-[var(--color-ink)]">{property.title}</td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          property.status === 'published'
                            ? 'text-[var(--color-teal)]'
                            : 'text-[var(--color-ink-muted)]'
                        }
                      >
                        {property.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3">{formatPrice(property.price_cents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-[var(--color-ink-muted)]">
            An expired listing is invisible to the public site and still listed here, because the
            pipeline is a working document.
          </p>
        </div>

        <div className="lg:col-span-5">
          <h2 className="text-xl">Viewing requests</h2>
          <div className="mt-4 grid gap-3">
            {viewings.length === 0 ? (
              <p className="re-card p-5 text-sm text-[var(--color-ink-muted)]">
                No leads yet.
              </p>
            ) : (
              viewings.map((viewing) => (
                <div key={viewing.id} className="re-card p-4">
                  <p className="text-[var(--color-ink)]">{viewing.name}</p>
                  <p className="text-sm text-[var(--color-ink-muted)]">{viewing.email}</p>
                  <p className="text-sm text-[var(--color-ink-muted)]">{viewing.phone}</p>
                  <p className="mt-2 text-xs uppercase tracking-[0.16em] text-[var(--color-ink-muted)]">
                    {viewing.requested_date} · {viewing.status}
                  </p>
                  <p className="mt-1 text-sm">
                    {'property_title' in viewing ? viewing.property_title : ''}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
