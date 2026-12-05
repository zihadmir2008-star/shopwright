import { ContactForm } from '@/components/ContactForm';
import { getSettings } from '@/lib/projects';

export const metadata = {
  title: 'Contact',
  description: 'Start a project with the studio, or just ask a question.',
};

export default async function ContactPage() {
  const settings = await getSettings();

  return (
    <section className="pf-container pt-12 md:pt-20">
      <p className="pf-eyebrow pf-reveal">Contact</p>
      <h1 className="pf-display pf-reveal mt-5 max-w-3xl">Tell us what you are trying to keep alive.</h1>

      <div className="pf-rule mt-12 grid gap-12 pt-10 md:grid-cols-12">
        <div className="md:col-span-7">
          <ContactForm />
        </div>
        <aside className="md:col-span-4 md:col-start-9">
          <p className="pf-eyebrow">Direct</p>
          <p className="mt-2">{settings.studio_email}</p>
          <p className="mt-1">{settings.studio_phone}</p>
          <p className="pf-eyebrow mt-8">Studio</p>
          <p className="mt-2">{settings.studio_address}</p>
          <p className="pf-eyebrow mt-8">Availability</p>
          <p className="mt-2">{settings.availability}</p>
          <p className="pf-eyebrow mt-8">Small print</p>
          <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
            We keep enquiries for 12 months, then delete them. No newsletter, no tracking pixel, no
            third-party analytics on this site.
          </p>
        </aside>
      </div>
    </section>
  );
}
