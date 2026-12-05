import Link from 'next/link';
import { DishArt } from '@/components/DishArt';
import { getSettings, listMenu, listOpenSlots } from '@/lib/menu';

/**
 * The service date the public site shows.
 *
 * It is the earliest date that still has an open seating — a restaurant does
 * not publish a menu for a night it has already closed the book for.
 */
export function nextServiceDate(): string {
  const date = new Date();
  for (let offset = 0; offset < 21; offset += 1) {
    const candidate = new Date(date.getTime() + offset * 86_400_000);
    const iso = candidate.toISOString().slice(0, 10);
    // The house is closed on Mondays.
    if (candidate.getUTCDay() !== 1) return iso;
  }
  return date.toISOString().slice(0, 10);
}

export default async function HomePage() {
  const serviceDate = nextServiceDate();
  const [settings, sections, slots] = await Promise.all([
    getSettings(),
    listMenu(serviceDate),
    listOpenSlots(serviceDate),
  ]);

  const preview = sections.slice(0, 2);
  const dishCount = sections.reduce((sum, section) => sum + section.items.length, 0);

  return (
    <>
      <section className="rest-container pt-20 md:pt-28">
        <p className="rest-eyebrow rest-reveal">Foundry District · Dinner only</p>
        <h1 className="rest-display rest-reveal mt-7 max-w-4xl">
          Fire, smoke, and whatever the season is doing.
        </h1>
        <p className="rest-reveal mt-8 max-w-xl text-lg leading-relaxed text-[var(--color-parchment-soft)]">
          A candlelit tasting room in the old foundry. One menu, three seatings, and a kitchen that
          cooks over embers rather than gas.
        </p>
        <div className="rest-reveal mt-10 flex flex-wrap items-center gap-4">
          <Link href="/reservations" className="rest-button">
            Reserve a table
          </Link>
          <Link href="/menu" className="rest-button rest-button-ghost">
            Read the menu
          </Link>
        </div>
      </section>

      <section className="rest-container mt-24" aria-labelledby="tonight">
        <h2 id="tonight" className="rest-eyebrow">
          Tonight · {serviceDate}
        </h2>
        <div className="rest-rule mt-6 grid gap-8 md:grid-cols-3">
          {slots.length === 0 ? (
            <p className="text-[var(--color-parchment-muted)]">
              The book is closed for tonight. The next service opens soon.
            </p>
          ) : (
            slots.map((slot) => {
              const remaining = slot.capacity - slot.booked;
              return (
                <div key={slot.id} className="pt-6">
                  <p className="font-[family-name:var(--font-display)] text-3xl">{slot.starts_at}</p>
                  <p className="mt-2 text-sm text-[var(--color-parchment-muted)]">
                    {remaining > 0
                      ? `${remaining} of ${slot.capacity} places left`
                      : 'Fully booked'}
                  </p>
                  <Link
                    href="/reservations"
                    className="rest-eyebrow mt-4 inline-block border border-[var(--color-hairline-strong)] px-3 py-2 transition-colors duration-500 hover:border-[var(--color-candle)] hover:text-[var(--color-candle)]"
                  >
                    Request this seating
                  </Link>
                </div>
              );
            })
          )}
        </div>
      </section>

      <section className="rest-container mt-28" aria-labelledby="menu-preview">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h2 id="menu-preview" className="rest-display-sm">
            From the menu
          </h2>
          <p className="rest-eyebrow">{dishCount} dishes this evening</p>
        </div>

        <div className="mt-8 grid gap-12 md:grid-cols-12">
          <div className="md:col-span-7">
            {preview.map((section) => (
              <div key={section.id} className="mb-12">
                <p className="rest-eyebrow">{section.name}</p>
                <ul className="mt-4">
                  {section.items.slice(0, 4).map((item) => (
                    <li key={item.id} className="rest-dish">
                      <div className="rest-dish-head">
                        <Link href={`/menu/${item.slug}`} className="rest-dish-name">
                          {item.name}
                        </Link>
                        <span className="rest-leader" aria-hidden="true" />
                        {item.price_cents === null ? (
                          <span className="rest-price">—</span>
                        ) : (
                          <span className="rest-price">
                            ${(item.price_cents / 100).toFixed(0)}
                          </span>
                        )}
                      </div>
                      <p className="mt-2 max-w-prose text-sm text-[var(--color-parchment-muted)]">
                        {item.description}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <Link href="/menu" className="rest-button rest-button-ghost">
              The full menu
            </Link>
          </div>

          <div className="md:col-span-5">
            <DishArt
              seed="ember-and-ash-interior"
              alt="Generated abstract artwork representing the candlelit dining room"
              className="rest-media w-full"
              ratio={3 / 4}
            />
            <p className="rest-eyebrow mt-4">
              The room seats thirty-four across three seatings
            </p>
          </div>
        </div>
      </section>

      <section className="rest-container mt-28">
        <div className="rest-rule grid gap-10 pt-10 md:grid-cols-3">
          <div>
            <p className="rest-eyebrow">The chef</p>
            <p className="mt-3 text-lg text-[var(--color-parchment-soft)]">
              {settings.chef_note ?? 'A kitchen of four, cooking over embers.'}
            </p>
          </div>
          <div>
            <p className="rest-eyebrow">Sourcing</p>
            <p className="mt-3 text-lg text-[var(--color-parchment-soft)]">
              {settings.sourcing_note ?? 'Everything is bought within forty miles.'}
            </p>
          </div>
          <div>
            <p className="rest-eyebrow">Allergens</p>
            <p className="mt-3 text-sm leading-relaxed text-[var(--color-parchment-muted)]">
              Every dish lists its allergens on the menu page, and every booking note is read by
              hand before service. Tell us on the form and we will take care of it.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
