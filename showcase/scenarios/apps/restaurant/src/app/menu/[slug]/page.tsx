import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DishArt } from '@/components/DishArt';
import { getDish } from '@/lib/menu';
import { nextServiceDate } from '../../page';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const dish = await getDish(slug, nextServiceDate());
  if (!dish) return { title: 'Dish not found' };
  return { title: dish.name, description: dish.description };
}

export default async function DishPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const serviceDate = nextServiceDate();
  const dish = await getDish(slug, serviceDate);
  if (!dish) notFound();

  return (
    <article className="rest-container pt-16 md:pt-24">
      <Link href="/menu" className="rest-eyebrow transition-colors duration-500 hover:text-[var(--color-candle)]">
        ← The menu
      </Link>

      <div className="mt-8 grid gap-12 md:grid-cols-12">
        <div className="md:col-span-7">
          <p className="rest-eyebrow rest-reveal">{dish.section_name}</p>
          <h1 className="rest-display rest-reveal mt-5">{dish.name}</h1>
          <p className="rest-reveal mt-7 max-w-xl text-lg leading-relaxed text-[var(--color-parchment-soft)]">
            {dish.description}
          </p>

          <div className="rest-rule mt-10 grid gap-6 pt-8 sm:grid-cols-2">
            <div>
              <p className="rest-eyebrow">Allergens</p>
              {dish.allergens.length > 0 ? (
                <p className="mt-3 text-[var(--color-parchment)]">
                  {dish.allergens.join(' · ')}
                </p>
              ) : (
                <p className="mt-3 text-[var(--color-parchment-muted)]">
                  No declared allergens. Ask the floor if you are unsure.
                </p>
              )}
            </div>
            <div>
              <p className="rest-eyebrow">Dietary</p>
              <p className="mt-3 text-[var(--color-parchment)]">
                {dish.dietary_tags.length > 0
                  ? dish.dietary_tags.join(' · ')
                  : 'No dietary tags'}
              </p>
            </div>
            <div>
              <p className="rest-eyebrow">Price</p>
              <p className="rest-price mt-3 text-2xl">
                {dish.price_cents === null
                  ? 'Included in the tasting menu'
                  : `$${(dish.price_cents / 100).toFixed(0)}`}
              </p>
            </div>
            <div>
              <p className="rest-eyebrow">Tonight</p>
              <p className="mt-3 text-[var(--color-parchment)]">
                {dish.availability_status === 'sold_out'
                  ? 'Sold out for this service'
                  : dish.availability_status === 'pre_order_only'
                    ? 'Pre-order only'
                    : 'Available'}
              </p>
              {dish.availability_note ? (
                <p className="mt-2 text-sm text-[var(--color-parchment-muted)]">
                  {dish.availability_note}
                </p>
              ) : null}
            </div>
          </div>

          <Link href="/reservations" className="rest-button mt-10">
            Reserve a table
          </Link>
        </div>

        <div className="md:col-span-5">
          <DishArt
            seed={dish.seed}
            alt={`Generated abstract artwork for ${dish.name}`}
            className="rest-media w-full"
            ratio={4 / 5}
          />
          <p className="rest-eyebrow mt-4">{dish.section_description}</p>
        </div>
      </div>
    </article>
  );
}
