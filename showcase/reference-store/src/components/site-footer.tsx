import Link from 'next/link';

/**
 * The storefront footer: the legal pages, the contact route and the copyright.
 */

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-black/10 bg-white/60">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-3">
        <div>
          <p className="font-heading text-lg">Aurelia Leatherworks</p>
          <p className="mt-2 max-w-sm text-sm text-black/70">Every bag is cut, stitched and finished by one pair of hands in our workshop.</p>
          <p className="mt-4 text-sm text-black/70">All prices are shown in $.</p>
        </div>
        <nav aria-label="Legal">
          <h2 className="text-sm font-semibold uppercase tracking-wide">Legal</h2>
          <ul className="mt-3 space-y-1 text-sm">
            <li>
              <Link href="/legal/privacy" className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">
                Privacy policy
              </Link>
            </li>
            <li>
              <Link href="/legal/terms" className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">
                Terms of sale
              </Link>
            </li>
          </ul>
        </nav>
        <nav aria-label="Contact">
          <h2 className="text-sm font-semibold uppercase tracking-wide">Contact</h2>
          <ul className="mt-3 space-y-1 text-sm">
            <li>
              <Link href="/contact" className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">
                Contact us
              </Link>
            </li>
            <li>
              <a
                href="mailto:orders@example.com"
                className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
              >
                orders@example.com
              </a>
            </li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-black/10 px-4 py-6 text-center text-sm text-black/70">
        <p>
          &copy; 2026 Aurelia Leatherworks. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
