import Link from 'next/link';
import { ProjectArt } from '@/components/ProjectArt';
import { listPublishedProjects, listServices } from '@/lib/projects';

export default async function HomePage() {
  const [projects, services] = await Promise.all([listPublishedProjects(), listServices()]);
  const featured = projects.slice(0, 4);

  return (
    <>
      <section className="pf-container pt-14 md:pt-24">
        <p className="pf-eyebrow pf-reveal">Independent design practice — est. 2014</p>
        <h1 className="pf-display pf-reveal mt-6 max-w-5xl">
          Design for things that
          <span className="text-[var(--color-accent)]"> have to last.</span>
        </h1>
        <div className="mt-10 grid gap-8 md:grid-cols-12">
          <p className="pf-reveal text-lg leading-relaxed md:col-span-5 md:col-start-7">
            We work in identity, editorial and digital products for organisations that intend to
            still be recognisable in ten years. Small studio, four people, no account managers.
          </p>
        </div>
      </section>

      <section className="pf-container mt-24" aria-labelledby="selected-work">
        <h2 id="selected-work" className="pf-eyebrow">
          Selected work
        </h2>

        {/* Deliberately uneven grid — a uniform four-up card grid is the visual
            signature of a template, and archetypes must not look templated. */}
        <div className="mt-8 grid gap-x-8 gap-y-16 md:grid-cols-12">
          {featured.map((project, index) => (
            <article
              key={project.id}
              className={[
                'pf-reveal',
                index % 4 === 0 ? 'md:col-span-7' : 'md:col-span-5',
                index % 4 === 2 ? 'md:col-start-2' : '',
                index % 4 === 3 ? 'md:col-start-7' : '',
              ].join(' ')}
            >
              <Link href={`/work/${project.slug}`} className="group block">
                <ProjectArt
                  seed={project.seed}
                  alt={`Generated abstract artwork for ${project.title}`}
                  ratio={index % 4 === 0 ? 16 / 10 : 4 / 3}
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
                  </span>
                </div>
              </Link>
            </article>
          ))}
        </div>

        <div className="mt-14">
          <Link href="/work" className="pf-button">
            All work
          </Link>
        </div>
      </section>

      <section className="pf-container mt-28" aria-labelledby="practice">
        <h2 id="practice" className="pf-display-sm">
          The practice
        </h2>
        <div className="mt-8 grid gap-x-8 gap-y-6 md:grid-cols-2">
          {services.map((service) => (
            <div key={service.id} className="pf-rule pt-5">
              <h3 className="font-[family-name:var(--font-display)] text-xl">{service.title}</h3>
              <p className="mt-2 max-w-prose text-[var(--color-ink-soft)]">{service.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="pf-container mt-28">
        <div className="bg-[var(--color-ink)] px-8 py-14 text-[var(--color-paper)] md:px-16 md:py-20">
          <p className="pf-eyebrow text-[var(--color-ink-muted)]">Start a conversation</p>
          <h2 className="pf-display-sm mt-4 max-w-3xl">
            Tell us what needs to last longer than the campaign.
          </h2>
          <Link href="/contact" className="pf-button pf-button-ghost mt-8 border-[var(--color-paper)] text-[var(--color-paper)] hover:bg-[var(--color-paper)] hover:text-[var(--color-ink)]">
            Get in touch
          </Link>
        </div>
      </section>
    </>
  );
}
