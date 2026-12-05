import Link from 'next/link';
import { cookies } from 'next/headers';
import { SESSION_COOKIE } from '@sc/app-core/session';
import { SignInForm } from '@/components/CheckoutControls';
import { getSessionSeller } from '@/lib/seller-session';
import { listSellerOrderLines, sellerBalance, listLedgerEntries } from '@/lib/ledger';

export const metadata = { title: 'Seller dashboard', robots: { index: false, follow: false } };

export default async function SellPage() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const seller = token ? await getSessionSeller(token) : null;

  if (!seller) {
    return (
      <section className="mk-container pt-16">
        <div className="max-w-sm">
          <p className="mk-eyebrow">Seller dashboard</p>
          <h1 className="mk-display mt-4">Sign in to your workshop.</h1>
          <div className="mk-panel mt-8 p-6">
            <SignInForm
              endpoint="/api/auth/seller-sign-in"
              hint="Two seeded makers are available: maker@aldercraft.test and maker2@bramble.test, both with DevSeller!2026"
            />
          </div>
        </div>
      </section>
    );
  }

  const [balance, lines, ledger] = await Promise.all([
    sellerBalance(seller.id),
    listSellerOrderLines(seller.id),
    listLedgerEntries(seller.id),
  ]);

  return (
    <section className="mk-container pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mk-eyebrow">Seller dashboard</p>
          <h1 className="mk-display mt-3">{seller.display_name}</h1>
        </div>
        <Link href="/admin" className="text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-platform)]">
          Operator console
        </Link>
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-4">
        <div className="mk-panel p-5">
          <p className="mk-eyebrow">Earned</p>
          <p className="mk-price mt-2 text-3xl">£{(balance.earned_cents / 100).toFixed(2)}</p>
        </div>
        <div className="mk-panel p-5">
          <p className="mk-eyebrow">Refunded</p>
          <p className="mk-price mt-2 text-3xl">£{(balance.refunded_cents / 100).toFixed(2)}</p>
        </div>
        <div className="mk-panel p-5">
          <p className="mk-eyebrow">Available</p>
          <p className="mk-price mt-2 text-3xl text-[var(--color-platform)]">
            £{(balance.available_cents / 100).toFixed(2)}
          </p>
        </div>
        <div className="mk-panel p-5">
          <p className="mk-eyebrow">Order lines</p>
          <p className="mk-price mt-2 text-3xl">{lines.length}</p>
        </div>
      </div>

      <p className="mt-4 text-xs text-[var(--color-ink-muted)]">
        The balance is the sum of the ledger below. It is derived, never a counter that drifts.
      </p>

      <div className="mt-10 grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <h2 className="mk-eyebrow">Order lines</h2>
          <div className="mk-panel mt-4 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--color-line)] text-left">
                  <th className="mk-eyebrow px-4 py-3">Item</th>
                  <th className="mk-eyebrow px-4 py-3">Fee</th>
                  <th className="mk-eyebrow px-4 py-3">Order</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line) => (
                  <tr key={line.id} className="border-b border-[var(--color-line)] last:border-0">
                    <td className="px-4 py-3">
                      {line.title_snapshot}{' '}
                      <span className="mk-ref text-[var(--color-ink-muted)]">× {line.quantity}</span>
                    </td>
                    <td className="px-4 py-3 mk-ref">
                      £{(line.commission_cents / 100).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 mk-ref text-[var(--color-ink-muted)]">
                      {line.order_reference}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-6">
          <h2 className="mk-eyebrow">The ledger</h2>
          <ul className="mk-panel mt-4 divide-y divide-[var(--color-line)]">
            {ledger.map((entry) => (
              <li key={entry.id} className="flex items-baseline justify-between gap-4 px-4 py-3 text-sm">
                <span>
                  <span className="mk-eyebrow mr-2">{entry.kind}</span>
                  {entry.memo}
                </span>
                <span className="mk-ref">
                  £{(entry.amount_cents / 100).toFixed(2)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
