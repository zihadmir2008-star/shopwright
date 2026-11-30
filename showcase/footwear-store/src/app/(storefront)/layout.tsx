import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { getCart } from '@/lib/cart';
import { getSession } from '@/lib/auth';

/**
 * The storefront shell. Every public, account and checkout route renders
 * inside it. The admin area deliberately does not — see `src/app/admin/layout.tsx`.
 */
export default async function StorefrontLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  const cart = await getCart(session);

  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <SiteHeader
        cartCount={cart.itemCount}
        cartTotal={cart.totals.grandTotal}
        isStaff={session?.isStaff ?? false}
      />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
