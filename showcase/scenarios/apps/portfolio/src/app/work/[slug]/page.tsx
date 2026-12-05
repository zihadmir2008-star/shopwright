import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ProjectArt } from '@/components/ProjectArt';
import { getPublishedProject, listProjectImages, listPublishedProjects } from '@/lib/projects';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const project = await getPublishedProject(slug);
  if (!project) return { title: 'Project not found' };
  return {
    title: project.title,
    description: project.summary,
    openGraph: { title: project.title, description: project.summary, type: 'article' },
  };
}

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const project = await getPublishedProject(slug);

  // A draft project resolves to null for an anonymous visitor, because RLS
  // refuses to return the row — so it 404s exactly like a missing project.
  if (!project) notFound();

  const [images, all] = await Promise.all([listProjectImages(project.id), listPublishedProjects()]);
  const related = all.filter((item) => item.id !== project.id).slice(0, 2);

  return (
    <article className="pf-container pt-12 md:pt-20">
      <p className="pf-eyebrow pf-reveal">
        {project.discipline} — {project.year}
      </p>
      <h1 className="pf-display pf-reveal mt-5">{project.title}</h1>
      <p className="pf-reveal mt-8 max-w-2xl text-lg leading-relaxed text-[var(--color-ink-soft)]">
        {project.summary}
      </p>

      <div className="pf-rule mt-10 grid gap-6 py-6 text-sm md:grid-cols-3">
        <div>
          <p className="pf-eyebrow">Client</p>
          <p className="mt-1">{project.client}</p>
        </div>
        <div>
          <p className="pf-eyebrow">Year</p>
          <p className="mt-1">{project.year}</p>
        </div>
        <div>
          <p className="pf-eyebrow">Discipline</p>
          <p className="mt-1">{project.discipline}</p>
        </div>
      </div>

      <div className="mt-10 grid gap-8 md:grid-cols-12">
        {images.map((image, index) => (
          <figure
            key={image.id}
            className={[
              'pf-reveal',
              index === 0 ? 'md:col-span-12' : 'md:col-span-6',
              index === 2 ? 'md:col-start-4' : '',
            ].join(' ')}
          >
            <ProjectArt
              seed={image.seed}
              alt={image.alt_text}
              ratio={index === 0 ? 16 / 9 : 4 / 3}
            />
            <figcaption className="pf-eyebrow mt-3">{image.alt_text}</figcaption>
          </figure>
        ))}
      </div>

      <div className="pf-rule mt-16 grid gap-8 pt-10 md:grid-cols-12">
        <div className="md:col-span-7 md:col-start-4">
          {project.body.split('\n\n').map((paragraph) => (
            <p key={paragraph.slice(0, 24)} className="mb-5 text-lg leading-relaxed">
              {paragraph}
            </p>
          ))}
        </div>
      </div>

      {related.length > 0 ? (
        <section className="mt-24" aria-labelledby="more-work">
          <h2 id="more-work" className="pf-eyebrow">
            More work
          </h2>
          <div className="mt-6 grid gap-8 md:grid-cols-2">
            {related.map((item) => (
              <Link key={item.id} href={`/work/${item.slug}`} className="group block">
                <ProjectArt
                  seed={item.seed}
                  alt={`Generated abstract artwork for ${item.title}`}
                  ratio={16 / 10}
                  className="transition-transform duration-500 group-hover:scale-[1.015]"
                />
                <p className="pf-index-title mt-3 font-[family-name:var(--font-display)] text-xl">
                  {item.title}
                </p>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </article>
  );
}
