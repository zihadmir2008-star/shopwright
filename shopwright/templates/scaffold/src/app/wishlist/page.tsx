import Link from 'next/link';

import { EmptyState } from '@/components/empty-state';

export const metadata = {
  title: 'Wishlist',
  description: 'The pieces you have saved for later.',
};

/**
 * The wishlist.
 *
 * Nothing is saved yet: a wishlist needs a signed-in shopper, and sign-in is
 * not connected. The page says so rather than pretending the list is empty
 * for a reason that has nothing to do with the shopper.
 */
export default function WishlistPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="font-heading text-3xl">Your wishlist</h1>
      <p className="mt-2 text-sm text-black/70">Saved pieces, kept for later.</p>

      <div className="mt-8">
        <EmptyState
          title="Nothing is saved yet"
          description="A wishlist needs an account, and accounts are not connected yet. The next step is a session that tells the server who you are."
          action={
            <Link
              href="/shop"
              className="inline-flex min-h-11 items-center justify-center rounded-md bg-brand px-5 text-sm font-semibold text-white"
            >
              Browse the collection
            </Link>
          }
        />
      </div>
    </div>
  );
}
