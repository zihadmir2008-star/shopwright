import Link from 'next/link';
import { getSession } from '@/lib/auth';
import { query } from '@/db/client';
import { deleteAddressAction, setDefaultAddressAction } from '@/app/actions/account';
import { AddressForm } from '@/components/address-form';

export const metadata = { title: 'Your addresses' };

export default async function AddressesPage() {
  const session = await getSession();
  if (!session) return null;

  const ctx = { userId: session.userId, appRole: 'customer' };

  const addresses = await query<{
    id: string;
    label: string;
    fullName: string;
    phone: string;
    line1: string;
    line2: string | null;
    city: string;
    region: string | null;
    postalCode: string;
    country: string;
    isDefault: boolean;
  }>(
    'app_customer',
    `SELECT id, label, full_name AS "fullName", phone, line1, line2, city, region,
            postal_code AS "postalCode", country, is_default AS "isDefault"
       FROM addresses WHERE user_id = $1 ORDER BY is_default DESC, created_at`,
    [ctx.userId],
    ctx,
  );

  return (
    <div>
      <h2 className="font-display text-xl font-bold text-ink">Addresses</h2>
      <p className="mt-1.5 text-sm text-ink-body">
        These are the addresses you can ship to. Only you can see them.
      </p>

      {addresses.length > 0 && (
        <ul className="mt-6 space-y-4">
          {addresses.map((address) => (
            <li
              key={address.id}
              className="rounded-2xl border border-line bg-surface-raised p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <address className="text-sm not-italic leading-relaxed text-ink-body">
                  <span className="font-semibold text-ink">{address.label}</span>
                  {address.isDefault && (
                    <span className="ml-2 rounded-pill bg-accent-soft px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-accent">
                      Default
                    </span>
                  )}
                  <span className="mt-1 block">{address.fullName}</span>
                  <span className="block">{address.phone}</span>
                  <span className="block">{address.line1}</span>
                  {address.line2 && <span className="block">{address.line2}</span>}
                  <span className="block">
                    {address.city}
                    {address.region ? `, ${address.region}` : ''} {address.postalCode}
                  </span>
                  <span className="block">{address.country}</span>
                </address>

                <div className="flex gap-2">
                  {!address.isDefault && (
                    <form action={setDefaultAddressAction}>
                      <input type="hidden" name="id" value={address.id} />
                      <button type="submit" className="btn btn-secondary btn-sm">
                        Make default
                      </button>
                    </form>
                  )}
                  <form action={deleteAddressAction}>
                    <input type="hidden" name="id" value={address.id} />
                    <button
                      type="submit"
                      className="btn btn-ghost btn-sm text-danger"
                      aria-label={`Delete address ${address.label}`}
                    >
                      Delete
                    </button>
                  </form>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <section className="mt-10 rounded-2xl border border-line bg-surface-raised p-6">
        <h3 className="font-display text-base font-bold text-ink">Add an address</h3>
        <AddressForm />
      </section>

      <p className="mt-6 text-xs text-ink-muted">
        Need a different name on the label?{' '}
        <Link href="/account/profile" className="underline underline-offset-2 hover:text-accent">
          Update your profile
        </Link>
        .
      </p>
    </div>
  );
}
