import Link from 'next/link';
import { ProjectArt } from '@/components/ProjectArt';
import { listDisciplines, listPublishedProjects } from '@/lib/projects';

export const metadata = {
  title: 'Work',
  description: 'Selected identity, editorial, digital product and art direction projects.',
};

export default async function WorkPage({
  searchParams,
}: {
  searchParams: Promise<{ discipline?: string }>;
}) {
  const { discipline } = await searchParams;
  const [projects, disciplines] = await Promise.all([listPublishedProjects(discipline), listDisciplines()]);

  return (
    <section className="pf-container pt-12 md:pt-20">
      <p className="pf-eyebrow pf-reveal">Work — {projects.length} projects</p>
      <h1 className="pf-display pf-reveal mt-5">Selected projects</h1>

      <nav aria-label="Filter by discipline" className="mt-10 flex flex-wrap items-center gap-3">
        <Link
          href="/work"
          className={[
            'pf-eyebrow border px-4 py-2 transition-colors duration-200',
            discipline
              ? 'border-[var(--color-line)] text-[var(--color-ink-muted)] hover:border-[var(--color-ink)]'
              : 'border-[var(--color-ink)] bg-[var(--color-ink)] text-[var(--color-paper)]',
          ].join(' ')}
        >
          All
        </Link>
        {disciplines.map((item) => (
          <Link
            key={item}
            href={`/work?discipline=${encodeURIComponent(item)}`}
            className={[
              'pf-eyebrow border px-4 py-2 transition-colors duration-200',
              discipline === item
                ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-[var(--color-paper)]'
                : 'border-[var(--color-line)] text-[var(--color-ink-muted)] hover:border-[var(--color-ink)]',
            ].join(' ')}
          >
            {item}
          </Link>
        ))}
      </nav>

      {projects.length === 0 ? (
        <p className="mt-16 max-w-prose text-[var(--color-ink-muted)]">
          No published projects in that discipline yet.
        </p>
      ) : (
        <div className="mt-12 grid gap-x-8 gap-y-14 md:grid-cols-12">
          {projects.map((project, index) => (
            <article
              key={project.id}
              className={[
                'pf-reveal',
                index % 3 === 0 ? 'md:col-span-7' : 'md:col-span-5',
                index % 3 === 2 ? 'md:col-start-8' : '',
              ].join(' ')}
            >
              <Link href={`/work/${project.slug}`} className="group block">
                <ProjectArt
                  seed={project.seed}
                  alt={`Generated abstract artwork for ${project.title}`}
                  ratio={index % 3 === 0 ? 16 / 10 : 4 / 3}
                  className="transition-transform duration-500 group-hover:scale-[1.015]"
                />
                <div className="pf-index-row mt-4">
                  <span className="pf-eyebrow">{String(index + 1).padStart(2, '0')}</span>
                  <span>
                    <span className="pf-index-title block font-[family-name:var(--font-display)] text-2xl">
                      {project.title}
                    </span>
                    <span className="pf-eyebrow mt-1 block">
                      {project.discipline} — {project.year}
                    </span>
                    <span className="mt-2 block text-[var(--color-ink-soft)]">{project.summary}</span>
                  </span>
                </div>
              </Link>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
