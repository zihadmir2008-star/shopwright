import { SavedSearchForm } from '@/components/SavedSearchForm';

export const metadata = {
  title: 'Saved searches',
  description: 'Keep a search and be told when something matching comes up.',
};

export default async function SavedPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  const currentFilters = Object.fromEntries(
    Object.entries(params).filter((entry): entry is [string, string] => Boolean(entry[1])),
  );

  return (
    <section className="re-container pt-14">
      <p className="re-eyebrow">Saved searches</p>
      <h1 className="re-display mt-4 max-w-2xl">Tell us what you are looking for.</h1>
      <p className="mt-5 max-w-xl text-[var(--color-ink-body)]">
        Save the current filters and we will write when a new property matches. No account, no
        newsletter, no tracking pixel.
      </p>

      <div className="re-card mt-10 max-w-xl p-6">
        {Object.keys(currentFilters).length > 0 ? (
          <p className="re-eyebrow mb-4">
            Saving: {Object.entries(currentFilters).map(([key, value]) => `${key}=${value}`).join(' · ')}
          </p>
        ) : (
          <p className="re-eyebrow mb-4">
            No filters set — this will save a search for everything.
          </p>
        )}
        <SavedSearchForm currentFilters={currentFilters} />
      </div>
    </section>
  );
}
