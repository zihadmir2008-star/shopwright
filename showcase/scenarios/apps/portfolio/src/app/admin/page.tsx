import { SESSION_COOKIE } from '@sc/app-core/session';
import { getSessionUser } from '@/lib/auth';
import { listAllProjects } from '@/lib/projects';
import { listContactMessages } from '@/lib/messages';

export const metadata = { title: 'Studio admin', robots: { index: false, follow: false } };

export default async function AdminPage() {
  const { cookies } = await import('next/headers');
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const user = token ? await getSessionUser(token) : null;

  if (!user) {
    return (
      <section className="pf-container pt-16 md:pt-24">
        <p className="pf-eyebrow pf-reveal">Studio admin</p>
        <h1 className="pf-display pf-reveal mt-5">Sign in</h1>
        <form
          action="/api/auth/sign-in"
          method="post"
          className="mt-10 grid max-w-md gap-5"
        >
          <label className="block">
            <span className="pf-eyebrow">Email</span>
            <input name="email" type="email" required className="pf-field mt-2" />
          </label>
          <label className="block">
            <span className="pf-eyebrow">Password</span>
            <input name="password" type="password" required className="pf-field mt-2" />
          </label>
          <button className="pf-button" type="submit">
            Sign in
          </button>
        </form>
        <p className="mt-6 text-sm text-[var(--color-ink-muted)]">
          The sign-in form posts to a JSON route handler in this build, so use the API in the
          acceptance smoke test rather than this form.
        </p>
      </section>
    );
  }

  const [projects, messages] = await Promise.all([listAllProjects(), listContactMessages()]);

  return (
    <section className="pf-container pt-12 md:pt-20">
      <p className="pf-eyebrow pf-reveal">Studio admin — {user.display_name}</p>
      <h1 className="pf-display pf-reveal mt-5">Content and enquiries</h1>

      <div className="mt-12 grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <h2 className="pf-eyebrow">Projects</h2>
          <ul className="mt-4">
            {projects.map((project) => (
              <li key={project.id} className="pf-index-row">
                <span className="pf-eyebrow">{project.year}</span>
                <span>
                  <span className="pf-index-title block font-[family-name:var(--font-display)] text-lg">
                    {project.title}
                  </span>
                  <span className="pf-eyebrow mt-1 block">
                    {project.discipline} — {project.status}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-6">
          <h2 className="pf-eyebrow">Enquiries</h2>
          {messages.length === 0 ? (
            <p className="mt-4 text-[var(--color-ink-muted)]">No enquiries yet.</p>
          ) : (
            <ul className="mt-4 grid gap-4">
              {messages.map((message) => (
                <li key={message.id} className="pf-rule pt-4">
                  <p className="font-[family-name:var(--font-display)] text-lg">{message.name}</p>
                  <p className="text-sm text-[var(--color-ink-muted)]">{message.email}</p>
                  <p className="mt-2 text-[var(--color-ink-soft)]">{message.message}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
