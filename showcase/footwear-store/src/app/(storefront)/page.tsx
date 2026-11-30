import Link from 'next/link';
import Image from 'next/image';
import { listProducts, getCategories } from '@/lib/catalog';
import { ProductCard } from '@/components/product-card';

export default async function HomePage() {
  const [featured, newArrivals, categories] = await Promise.all([
    listProducts({ sort: 'featured', perPage: 8 }),
    listProducts({ collection: 'new-arrivals', sort: 'newest', perPage: 4 }),
    getCategories(),
  ]);

  const heroShoes = featured.products.slice(0, 3);

  return (
    <>
      {/* Hero — the reference's wide promotional band ------------------------ */}
      <section className="relative overflow-hidden bg-gradient-to-br from-accent-soft via-surface to-surface-sunken">
        <div className="container-page grid items-center gap-8 py-14 md:grid-cols-[1.05fr_1fr] md:py-20">
          <div className="relative z-10">
            <p className="mb-4 inline-flex items-center gap-2 rounded-pill border border-accent/30 bg-surface-raised px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-accent">
              <span className="h-1.5 w-1.5 rounded-pill bg-accent" aria-hidden="true" />
              Resolvable by design
            </p>
            <h1 className="text-balance text-[clamp(2.4rem,1.6rem+3.2vw,3.75rem)] font-bold leading-[1.05]">
              Built for the
              <br />
              long way round.
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-ink-body md:text-lg">
              Vegetable-tanned leather, Goodyear welts and rubber cup soles. Made in a workshop
              of twenty-two people, resoled rather than replaced, and priced without a seasonal
              markdown attached.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/shop" className="btn btn-primary btn-lg">
                Shop the range
              </Link>
              <Link href="/about" className="btn btn-secondary btn-lg">
                How we make them
              </Link>
            </div>
          </div>

          <div className="relative hidden h-[380px] md:block" aria-hidden="true">
            {heroShoes.map((product, index) => (
              <div
                key={product.id}
                className="absolute overflow-hidden rounded-2xl bg-surface-raised shadow-[0_18px_40px_-24px_rgba(28,25,23,0.45)]"
                style={{
                  width: '280px',
                  height: '280px',
                  left: `${index * 118}px`,
                  top: `${index === 1 ? 54 : index === 2 ? 108 : 0}px`,
                  transform: `rotate(${index === 1 ? 2 : index === 2 ? 4 : -3}deg)`,
                  zIndex: index,
                }}
              >
                <Image src={product.imageUrl} alt="" fill sizes="280px" className="object-contain p-4" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Category strip -------------------------------------------------------- */}
      <section className="container-page py-14 md:py-20">
        <h2 className="section-heading">
          <span>Shop by category</span>
        </h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {categories.map((c) => (
            <li key={c.slug}>
              <Link
                href={`/category/${c.slug}`}
                className="group flex h-full flex-col justify-between rounded-2xl border border-line bg-surface-raised p-5 transition-colors hover:border-ink"
              >
                <span className="font-display text-lg font-bold text-ink">{c.name}</span>
                <span className="mt-3 text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted transition-colors group-hover:text-accent">
                  {c.count} {c.count === 1 ? 'model' : 'models'} →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Featured ------------------------------------------------------------- */}
      <section className="container-page pb-14 md:pb-20">
        <h2 className="section-heading">
          <span>Featured</span>
        </h2>
        <div className="grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
          {featured.products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
        <div className="mt-12 flex justify-center">
          <Link href="/shop" className="btn btn-secondary btn-lg">
            View all products
          </Link>
        </div>
      </section>

      {/* Brand band ------------------------------------------------------------ */}
      <section className="bg-deep text-ink-inverse">
        <div className="container-page grid gap-10 py-16 md:grid-cols-3 md:py-24">
          {[
            {
              title: 'Resolable, not disposable',
              body: 'Every pair we can resole, we tell you on the product page. If it cannot be resoled, we say so rather than hiding it.',
            },
            {
              title: 'Honest stock',
              body: 'A sold-out size is sold out. We publish per-size availability instead of pretending a size is available and taking your order anyway.',
            },
            {
              title: 'One workshop',
              body: 'Twenty-two people cut, last and finish every pair in one room. No seasonal production lines, no end-of-line clearance.',
            },
          ].map((pillar) => (
            <div key={pillar.title}>
              <h3 className="font-display text-xl font-bold text-ink-inverse">{pillar.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-ink-inverse/70">{pillar.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* New arrivals --------------------------------------------------------- */}
      {newArrivals.products.length > 0 && (
        <section className="container-page py-14 md:py-20">
          <h2 className="section-heading">
            <span>New arrivals</span>
          </h2>
          <div className="grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-4">
            {newArrivals.products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* Resole band ----------------------------------------------------------- */}
      <section className="container-page pb-14 md:pb-20">
        <div className="grid items-center gap-8 rounded-2xl border border-line bg-surface-raised p-8 md:grid-cols-2 md:p-12">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">
              The resole service
            </p>
            <h2 className="mt-3 text-balance">Wear them out. We will put them back.</h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-body">
              Send a pair back and we will replace the sole — $65 for anything we make. Repairs are
              free for the first twelve months, and free forever if a seam fails.
            </p>
            <Link href="/returns-policy" className="btn btn-primary mt-7">
              How returns work
            </Link>
          </div>
          <dl className="grid grid-cols-2 gap-4">
            {[
              { k: '$65', v: 'Full resole, any model' },
              { k: '30 days', v: 'Returns, no argument' },
              { k: '12 months', v: 'Free repairs' },
              { k: '6 weeks', v: 'Typical restock cycle' },
            ].map((stat) => (
              <div key={stat.k} className="rounded-xl bg-surface p-5">
                <dt className="font-display text-2xl font-bold text-ink">{stat.k}</dt>
                <dd className="mt-1 text-xs leading-relaxed text-ink-muted">{stat.v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Newsletter ------------------------------------------------------------ */}
      <section className="border-t border-line bg-surface-sunken">
        <div className="container-page flex flex-col items-start justify-between gap-6 py-14 md:flex-row md:items-center md:py-16">
          <div>
            <h2 className="text-balance">Restock notes</h2>
            <p className="mt-2 max-w-md text-sm text-ink-body">
              One email a month: what came back, what is nearly gone, and nothing else.
            </p>
          </div>
          <form action="/newsletter" method="post" className="flex w-full max-w-md gap-2">
            <label htmlFor="newsletter-email" className="sr-only">
              Email address
            </label>
            <input
              id="newsletter-email"
              name="email"
              type="email"
              required
              placeholder="you@example.com"
              className="field-input flex-1"
            />
            <button type="submit" className="btn btn-primary">
              Subscribe
            </button>
          </form>
        </div>
      </section>
    </>
  );
}
