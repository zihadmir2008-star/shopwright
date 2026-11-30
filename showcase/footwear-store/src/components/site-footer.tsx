import Link from 'next/link';
import { CairnMark } from './brand';

const SHOP_LINKS = [
  { href: '/category/sneakers', label: 'Sneakers' },
  { href: '/category/running', label: 'Running Shoes' },
  { href: '/category/casual', label: 'Casual Shoes' },
  { href: '/category/formal', label: 'Formal Shoes' },
  { href: '/category/sports', label: 'Sports Shoes' },
  { href: '/category/boots', label: 'Boots' },
];

const HELP_LINKS = [
  { href: '/faq', label: 'FAQ' },
  { href: '/shipping-policy', label: 'Shipping Policy' },
  { href: '/returns-policy', label: 'Returns & Refunds' },
  { href: '/size-guide', label: 'Size Guide' },
];

const STUDIO_LINKS = [
  { href: '/about', label: 'About' },
  { href: '/journal', label: 'Journal' },
  { href: '/contact', label: 'Contact' },
  { href: '/careers', label: 'Careers' },
];

const COMMERCE_LINKS = [
  { href: '/collection/new-arrivals', label: 'New Arrivals' },
  { href: '/collection/best-sellers', label: 'Best Sellers' },
  { href: '/corporate', label: 'Corporate & Team Orders' },
  { href: '/stockists', label: 'Stockists' },
];

export function SiteFooter() {
  return (
    <footer className="mt-24 bg-deep text-ink-inverse">
      <div className="container-page grid gap-10 py-16 md:grid-cols-2 lg:grid-cols-5">
        {/* Brand column ---------------------------------------------------- */}
        <div className="lg:col-span-2">
          <div className="flex items-center gap-2.5">
            <CairnMark className="h-9 w-9 text-ink-inverse" />
            <span className="font-display text-xl font-bold tracking-[0.18em]">
              CAIRN<span className="text-accent-bright">&amp;</span>CO.
            </span>
          </div>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink-inverse/70">
            A workshop making resolable footwear. Vegetable-tanned leather, Goodyear welts and
            stock levels we publish honestly.
          </p>
          <div className="mt-6 space-y-1.5 text-sm text-ink-inverse/80">
            <p>
              <a href="mailto:hello@cairn.example" className="hover:text-accent-bright">
                hello@cairn.example
              </a>
            </p>
            <p>
              <a href="tel:+15550142222" className="hover:text-accent-bright">
                +1 555 014 2222
              </a>
            </p>
          </div>
        </div>

        <FooterColumn title="Shop" links={SHOP_LINKS} />
        <FooterColumn title="Help" links={HELP_LINKS} />
        <FooterColumn title="The studio" links={STUDIO_LINKS} />
        <FooterColumn title="More" links={COMMERCE_LINKS} />
      </div>

      <div className="border-t border-white/10">
        <div className="container-page flex flex-col gap-3 py-6 text-[13px] text-ink-inverse/60 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} CAIRN &amp; CO. A demonstration project — not a real shop.</p>
          <ul className="flex flex-wrap gap-4">
            <li>
              <Link href="/privacy-policy" className="hover:text-ink-inverse">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link href="/terms-conditions" className="hover:text-ink-inverse">
                Terms &amp; Conditions
              </Link>
            </li>
            <li>
              <Link href="/returns-policy" className="hover:text-ink-inverse">
                Refund and Returns Policy
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: { href: string; label: string }[];
}) {
  return (
    <nav aria-label={title}>
      <h3 className="mb-4 text-xs font-bold uppercase tracking-[0.18em] text-ink-inverse">
        {title}
      </h3>
      <ul className="space-y-2.5 text-sm">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="text-ink-inverse/70 transition-colors hover:text-accent-bright">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
