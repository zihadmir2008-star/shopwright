import Link from 'next/link';

/**
 * The account overview.
 *
 * Authentication is not wired up yet. The page says so plainly and names the
 * next step, rather than pretending a shopper can sign in.
 */
export default function AccountPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <p className="text-sm uppercase tracking-[0.2em] text-black/60">Account</p>
      <h1 className="mt-3 font-heading text-3xl">Your account</h1>

      <div className="mt-6 rounded-lg border border-black/10 bg-white p-6">
        <h2 className="font-heading text-xl">Signing in is not connected yet</h2>
        <p className="mt-2 text-black/75">
          This storefront can take an order without an account. There is no sign-in page, no password
          reset and no session cookie yet, so nothing you see here is tied to a person.
        </p>

        <h3 className="mt-6 font-semibold">The next step</h3>
        <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm text-black/75">
          <li>
            Add <span className="font-mono">src/lib/session.ts</span> that reads the signed session
            cookie and returns the user id, or null when there is none.
          </li>
          <li>
            Put the sign-in and sign-out routes under{' '}
            <span className="font-mono">src/app/(account)/</span> and protect the pages that need one.
          </li>
          <li>
            Store the role from the <span className="font-mono">user_roles</span> table and gate the
            admin screens with the permissions matrix.
          </li>
        </ol>
        <p className="mt-4 text-sm text-black/75">
          Until that exists, orders are collected at checkout and confirmed by email, which is enough
          for a first release.
        </p>
      </div>

      <ul className="mt-8 space-y-2">
        <li>
          <Link href="/shop" className="inline-flex min-h-11 items-center underline underline-offset-4">
            Browse the collection
          </Link>
        </li>
        <li>
          <Link href="/cart" className="inline-flex min-h-11 items-center underline underline-offset-4">
            Open your bag
          </Link>
        </li>
      </ul>
    </div>
  );
}
