import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';

export const metadata: Metadata = {
  title: { default: 'Admin', template: '%s | Admin — CAIRN & CO.' },
  robots: { index: false, follow: false },
};

type NavItem = { href: string; label: string; permission?: string };

const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: 'Overview',
    items: [{ href: '/admin', label: 'Dashboard' }],
  },
  {
    group: 'Catalogue',
    items: [
      { href: '/admin/products', label: 'Products', permission: 'products.read' },
      { href: '/admin/inventory', label: 'Inventory', permission: 'inventory.read' },
      { href: '/admin/reviews', label: 'Reviews', permission: 'reviews.moderate' },
    ],
  },
  {
    group: 'Commerce',
    items: [
      { href: '/admin/orders', label: 'Orders', permission: 'orders.read' },
      { href: '/admin/customers', label: 'Customers', permission: 'customers.read' },
      { href: '/admin/coupons', label: 'Coupons', permission: 'marketing.write' },
    ],
  },
  {
    group: 'Content',
    items: [
      { href: '/admin/content', label: 'Pages & FAQs', permission: 'content.write' },
      { href: '/admin/newsletter', label: 'Newsletter', permission: 'marketing.write' },
    ],
  },
  {
    group: 'Access',
    items: [
      { href: '/admin/staff', label: 'Staff & roles', permission: 'staff.manage' },
      { href: '/admin/audit', label: 'Audit log', permission: 'audit.read' },
    ],
  },
];

/**
 * The admin is a separate application surface: its own layout, its own
 * navigation, its own information density. It never inherits the storefront
 * header or footer.
 *
 * The guard here is only the first of two layers. Every mutation also calls
 * `requireStaff(permission)` and runs under a scoped Postgres role, so the
 * database refuses anything the signed-in role is not allowed to do.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session || !session.isStaff) redirect('/login?next=%2Fadmin');

  return (
    <div className="flex min-h-screen flex-col bg-surface-sunken lg:flex-row">
      <aside className="shrink-0 bg-deep text-ink-inverse lg:w-[248px] lg:min-h-screen">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
          <Link href="/admin" className="flex items-center gap-2">
            <span className="font-display text-base font-bold tracking-[0.18em]">CAIRN</span>
            <span className="text-accent-bright">&amp;</span>
            <span className="font-display text-base font-bold tracking-[0.18em]">ADMIN</span>
          </Link>
          <Link
            href="/"
            className="text-xs font-semibold text-ink-inverse/60 underline underline-offset-2 hover:text-ink-inverse lg:hidden"
          >
            Store
          </Link>
        </div>

        <nav className="px-4 py-5" aria-label="Admin">
          {NAV.map((section) => {
            const visible = section.items.filter(
              (item) => !item.permission || session.permissions.includes(item.permission),
            );
            if (visible.length === 0) return null;
            return (
              <div key={section.group} className="mb-6">
                <p className="mb-2 px-3 text-[11px] font-bold uppercase tracking-[0.16em] text-ink-inverse/40">
                  {section.group}
                </p>
                <ul className="space-y-0.5">
                  {visible.map((item) => (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className="block rounded-pill px-3 py-2 text-sm font-semibold text-ink-inverse/75 transition-colors hover:bg-white/10 hover:text-ink-inverse"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </nav>

        <div className="hidden border-t border-white/10 px-6 py-5 lg:block">
          <p className="text-xs text-ink-inverse/50">Signed in as</p>
          <p className="mt-0.5 text-sm font-semibold text-ink-inverse">{session.email}</p>
          <p className="mt-1 text-xs capitalize text-ink-inverse/50">
            {session.roles.filter((r) => r !== 'customer').join(', ') || 'customer'}
          </p>
          <Link
            href="/"
            className="mt-3 inline-block text-xs font-semibold text-accent-bright underline underline-offset-2"
          >
            Back to the storefront
          </Link>
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-5 md:p-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
