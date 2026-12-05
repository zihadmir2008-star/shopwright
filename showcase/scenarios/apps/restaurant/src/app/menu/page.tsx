import type { Metadata } from 'next';
import Link from 'next/link';
import { DishArt } from '@/components/DishArt';
import { listMenu } from '@/lib/menu';
import { nextServiceDate } from '../page';

export const metadata: Metadata = {
  title: 'Menu',
  description: 'One menu, served over three seatings each evening, with allergens on every dish.',
};

export default async function MenuPage() {
  const serviceDate = nextServiceDate();
  const sections = await listMenu(serviceDate);

  return (
    <section className="rest-container pt-16 md:pt-24">
      <p className="rest-eyebrow rest-reveal">The menu · {serviceDate}</p>
      <h1 className="rest-display rest-reveal mt-6 max-w-3xl">What the kitchen is cooking.</h1>
      <p className="rest-reveal mt-7 max-w-xl text-[var(--color-parchment-soft)]">
        The menu changes with the market. Allergens are listed on every dish, and a dish that has
        sold out is simply not shown.
      </p>

      <nav aria-label="Menu sections" className="rest-rule mt-10 flex flex-wrap gap-x-6 gap-y-3 pt-5">
        {sections.map((section) => (
          <a
            key={section.id}
            href={`#${section.id}`}
            className="rest-eyebrow transition-colors duration-500 hover:text-[var(--color-candle)]"
          >
            {section.name}
          </a>
        ))}
      </nav>

      <div className="mt-14 grid gap-16 md:grid-cols-12">
        <div className="md:col-span-8">
          {sections.map((section) => (
            <section key={section.id} id={section.id} className="mb-16 scroll-mt-32">
              <h2 className="rest-display-sm">{section.name}</h2>
              <p className="mt-3 max-w-prose text-sm text-[var(--color-parchment-muted)]">
                {section.description}
              </p>
              <ul className="mt-6">
                {section.items.map((item) => (
                  <li key={item.id} className="rest-dish">
                    <div className="rest-dish-head">
                      <Link href={`/menu/${item.slug}`} className="rest-dish-name">
                        {item.name}
                      </Link>
                      <span className="rest-leader" aria-hidden="true" />
                      {item.price_cents === null ? (
                        <span className="rest-price">included</span>
                      ) : (
                        <span className="rest-price">${(item.price_cents / 100).toFixed(0)}</span>
                      )}
                    </div>
                    <p className="mt-2 max-w-prose text-sm text-[var(--color-parchment-muted)]">
                      {item.description}
                    </p>
                    <p className="mt-3 flex flex-wrap items-center gap-2">
                      {item.allergens.length > 0 ? (
                        <span className="rest-eyebrow border border-[var(--color-hairline-strong)] px-2 py-1">
                          contains {item.allergens.join(', ')}
                        </span>
                      ) : (
                        <span className="rest-eyebrow border border-[var(--color-hairline-strong)] px-2 py-1">
                          no declared allergens
                        </span>
                      )}
                      {item.dietary_tags.map((tag) => (
                        <span
                          key={tag}
                          className="rest-eyebrow border border-[var(--color-candle-deep)] px-2 py-1 text-[var(--color-candle)]"
                        >
                          {tag}
                        </span>
                      ))}
                      {item.availability_status === 'pre_order_only' ? (
                        <span className="rest-eyebrow border border-[var(--color-candle)] px-2 py-1 text-[var(--color-candle)]">
                          pre-order only
                        </span>
                      ) : null}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <aside className="md:col-span-4">
          <DishArt
            seed="ember-and-ash-menu"
            alt="Generated abstract artwork for the Ember and Ash menu"
            className="rest-media w-full"
            ratio={4 / 5}
          />
          <p className="rest-eyebrow mt-4">A printed menu, kept in the same shape since 2016</p>
        </aside>
      </div>
    </section>
  );
}
