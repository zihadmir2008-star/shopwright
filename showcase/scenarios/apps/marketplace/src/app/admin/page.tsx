import Link from 'next/link';
import { cookies } from 'next/headers';
import { SESSION_COOKIE } from '@sc/app-core/session';
import { SignInForm } from '@/components/CheckoutControls';
import { getOperatorSession } from '@/lib/auth';
import { listAllMakers, listAllListings } from '@/lib/catalog';
import { listAllDisputes } from '@/lib/ledger';
import { query } from '@/db';

export const metadata = { title: 'Operator console', robots: { index: false, follow: false } };

export default async function AdminPage() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const operator = token ? await getOperatorSession(token) : null;

  if (!operator) {
    return (
      <section className="mk-container pt-16">
        <div className="max-w-sm">
          <p className="mk-eyebrow">Operator console</p>
          <h1 className="mk-display mt-4">Sign in.</h1>
          <div className="mk-panel mt-8 p-6">
            <SignInForm
              endpoint="/api/auth/operator-sign-in"
              hint="A seeded operator is available for the acceptance run: operator@commonwork.test / DevOperator!2026"
            />
          </div>
        </div>
      </section>
    );
  }

  const [makers, listings, disputes, totals] = await Promise.all([
    listAllMakers(),
    listAllListings(),
    listAllDisputes(),
    query<{ gmv: string; commission: string }>(
      'mk_staff',
      `SELECT COALESCE(SUM(unit_price_cents * quantity), 0)::text AS gmv,
              COALESCE(SUM(commission_cents), 0)::text AS commission
       FROM mk_order_items`,
      [],
      { userId: operator.id, appRole: 'mk_staff' },
    ),
  ]);

  const gmv = Number(totals[0]?.gmv ?? 0);
  const commission = Number(totals[0]?.commission ?? 0);

  return (
    <section className="mk-container pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mk-eyebrow">Operator console</p>
          <h1 className="mk-display mt-3">{operator.display_name}</h1>
        </div>
        <Link href="/sell" className="text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-platform)]">
          Seller dashboard
        </Link>
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-4">
        <div className="mk-panel p-5">
          <p className="mk-eyebrow">GMV</p>
          <p className="mk-price mt-2 text-3xl">£{(gmv / 100).toFixed(2)}</p>
        </div>
        <div className="mk-panel p-5">
          <p className="mk-eyebrow">Commission revenue</p>
          <p className="mk-price mt-2 text-3xl text-[var(--color-platform)]">
            £{(commission / 100).toFixed(2)}
          </p>
        </div>
        <div className="mk-panel p-5">
          <p className="mk-eyebrow">Makers</p>
          <p className="mk-price mt-2 text-3xl">{makers.length}</p>
        </div>
        <div className="mk-panel p-5">
          <p className="mk-eyebrow">Open disputes</p>
          <p className="mk-price mt-2 text-3xl">
            {disputes.filter((dispute) => dispute.status === 'open').length}
          </p>
        </div>
      </div>

      <div className="mt-12 grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <h2 className="mk-eyebrow">Maker queue</h2>
          <ul className="mk-panel mt-4 divide-y divide-[var(--color-line)]">
            {makers.map((maker) => (
              <li key={maker.id} className="flex items-baseline justify-between gap-4 px-4 py-3 text-sm">
                <span>
                  <span
                    className="mk-maker-dot mr-2 inline-block align-middle"
                    style={{ background: maker.accent }}
                    aria-hidden="true"
                  />
                  {maker.shop_name}
                </span>
                <span
                  className={
                    maker.status === 'verified'
                      ? 'text-[var(--color-platform)]'
                      : 'text-[var(--color-warn)]'
                  }
                >
                  {maker.status}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-6">
          <h2 className="mk-eyebrow">Disputes</h2>
          {disputes.length === 0 ? (
            <p className="mk-panel mt-4 p-5 text-sm text-[var(--color-ink-muted)]">
              No disputes.
            </p>
          ) : (
            <ul className="mk-panel mt-4 divide-y divide-[var(--color-line)]">
              {disputes.map((dispute) => (
                <li key={dispute.id} className="px-4 py-3 text-sm">
                  <div className="flex items-baseline justify-between gap-4">
                    <span>{dispute.title_snapshot}</span>
                    <span className="mk-ref text-[var(--color-ink-muted)]">
                      {dispute.status}
                    </span>
                  </div>
                  <p className="mt-1 text-[var(--color-ink-muted)]">{dispute.reason}</p>
                  <p className="mt-1 mk-ref text-[var(--color-ink-muted)]">
                    {dispute.order_reference} · {dispute.seller_name}
                  </p>
                </li>
              ))}
            </ul>
          )}

          <h2 className="mk-eyebrow mt-8">Listings</h2>
          <p className="mt-3 text-sm text-[var(--color-ink-muted)]">
            {listings.length} listings across the platform, including drafts and listings still in
            moderation.
          </p>
        </div>
      </div>
    </section>
  );
}
