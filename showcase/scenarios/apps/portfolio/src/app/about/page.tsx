import { listServices, getSettings } from '@/lib/projects';

export const metadata = {
  title: 'Studio',
  description: 'Who we are, how we work and what we are good at.',
};

export default async function AboutPage() {
  const [services, settings] = await Promise.all([listServices(), getSettings()]);

  return (
    <section className="pf-container pt-12 md:pt-20">
      <p className="pf-eyebrow pf-reveal">The studio</p>
      <h1 className="pf-display pf-reveal mt-5 max-w-4xl">
        Four people, one workshop, a long list of small decisions.
      </h1>

      <div className="pf-rule mt-12 grid gap-10 pt-10 md:grid-cols-12">
        <div className="md:col-span-5">
          <p className="pf-eyebrow">How we work</p>
        </div>
        <div className="md:col-span-7">
          <p className="text-lg leading-relaxed">
            {settings.studio_name} is a design practice that takes on a small number of projects a
            year. We work directly with the people who will live with the result — the operations
            team that publishes the newsletter, the engineers who maintain the product, the board
            that signs the poster.
          </p>
          <p className="mt-5 text-lg leading-relaxed">
            We are deliberately not a full-service agency. There is no account layer between you and
            the person doing the work, and no department that will ask for a bigger logo.
          </p>
        </div>
      </div>

      <section className="mt-20" aria-labelledby="capabilities">
        <h2 id="capabilities" className="pf-display-sm">
          Capabilities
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

      <section className="mt-20" aria-labelledby="studio-facts">
        <h2 id="studio-facts" className="pf-display-sm">
          Studio facts
        </h2>
        <dl className="pf-rule mt-8 grid gap-x-8 gap-y-5 py-8 md:grid-cols-2">
          <div>
            <dt className="pf-eyebrow">Address</dt>
            <dd className="mt-1">{settings.studio_address}</dd>
          </div>
          <div>
            <dt className="pf-eyebrow">Availability</dt>
            <dd className="mt-1">{settings.availability}</dd>
          </div>
          <div>
            <dt className="pf-eyebrow">Email</dt>
            <dd className="mt-1">{settings.studio_email}</dd>
          </div>
          <div>
            <dt className="pf-eyebrow">Telephone</dt>
            <dd className="mt-1">{settings.studio_phone}</dd>
          </div>
        </dl>
      </section>
    </section>
  );
}
