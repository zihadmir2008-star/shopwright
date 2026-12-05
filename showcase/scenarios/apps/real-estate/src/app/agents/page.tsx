import Link from 'next/link';
import { query } from '@/db';

export const metadata = {
  title: 'Our agents',
  description: 'The people who hold the keys, and how to reach them.',
};

type AgentRow = {
  id: string;
  slug: string;
  display_name: string;
  title: string;
  email: string;
  phone: string;
};

export default async function AgentsPage() {
  const agents = await query<AgentRow>(
    're_anon',
    `SELECT id, slug, display_name, title, email, phone
     FROM re_agents ORDER BY display_name ASC`,
  );

  return (
    <section className="re-container pt-14">
      <p className="re-eyebrow">Our agents</p>
      <h1 className="re-display mt-4 max-w-2xl">Three people, one office, no call centre.</h1>

      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {agents.map((agent) => (
          <div key={agent.id} className="re-card p-5">
            <h2 className="text-lg">{agent.display_name}</h2>
            <p className="mt-1 text-sm text-[var(--color-ink-muted)]">{agent.title}</p>
            <p className="mt-4 text-sm">
              <a href={`tel:${agent.phone}`} className="hover:text-[var(--color-teal)]">
                {agent.phone}
              </a>
            </p>
            <p className="text-sm">
              <a href={`mailto:${agent.email}`} className="hover:text-[var(--color-teal)]">
                {agent.email}
              </a>
            </p>
            <Link
              href={`/agents/${agent.slug}`}
              className="re-button re-button-ghost mt-5 w-full"
            >
              View their listings
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}
