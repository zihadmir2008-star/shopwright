import { hashPassword } from '@sc/app-core/session';
import { withAdmin } from '@sc/db-core/migrate';
import { ADMIN_CONNECTION_STRING } from './index';

/**
 * Synthetic seed data for the portfolio scenario.
 *
 * Nothing here is a real client, a real award or a real review. The studio, the
 * projects and the people are invented for the acceptance run, and the site
 * says so.
 */

const PROJECTS = [
  {
    slug: 'harbour-lines',
    title: 'Harbour Lines',
    discipline: 'Brand identity',
    client: 'Harbour Line Ferries',
    year: 2025,
    summary:
      'A wayfinding and identity system for a regional ferry operator, built around one rule: the sign is never allowed to be cleverer than the crossing.',
    body:
      'Harbour Line Ferries run eleven routes across a cold coastline. Their old identity was a wave logo used in fourteen different weights. We replaced it with a single rule: one colour per route, one typeface, and a ticket that reads like a timetable.\n\nThe work shipped as a 40-page manual, a set of eleven terminal signs, and the livery for six vessels. Route colour is now the only thing a passenger needs to find the right gate.',
    status: 'published',
    accent: '#e2542c',
    seed: 'harbour-lines-2025',
    sort_order: 1,
    images: [
      { alt: 'Ferry terminal sign in the route colour system', seed: 'harbour-sign-1' },
      { alt: 'Ticket stock showing the eleven route colours', seed: 'harbour-ticket-2' },
    ],
  },
  {
    slug: 'quiet-machines',
    title: 'Quiet Machines',
    discipline: 'Editorial',
    client: 'Ninth Press',
    year: 2024,
    summary:
      'Art direction for a 240-page book on industrial sound, where every image is a long exposure and every caption is set to the same baseline.',
    body:
      'Ninth Press wanted a book that could be read in an evening and looked at for a year. We built a grid with a single baseline, set all captions in one size, and let the photography carry the scale.\n\nThe cover was printed twice before it was right. It is a photograph of a turbine taken at a one-second exposure, so it reads as a flat grey field until you hold it at an angle.',
    status: 'published',
    accent: '#2f4858',
    seed: 'quiet-machines-2024',
    sort_order: 2,
    images: [
      { alt: 'One-second exposure of a turbine', seed: 'turbine-1' },
      { alt: 'Spread showing the single-baseline caption grid', seed: 'spread-2' },
    ],
  },
  {
    slug: 'slow-garden',
    title: 'Slow Garden',
    discipline: 'Digital product',
    client: 'Fen & Furrow',
    year: 2025,
    summary:
      'A planting-planner for a market garden that refuses notifications, refuses accounts, and works on a phone in a muddy field.',
    body:
      'Fen & Furrow sell seedlings to people who already know what they are doing. The planner we built does one thing: plan a bed, and print it.\n\nThere is no account. The plan lives in the URL. There are no notifications, because the only reminder that matters is the frost date, which the app shows on the plan itself.',
    status: 'published',
    accent: '#3f6b45',
    seed: 'slow-garden-2025',
    sort_order: 3,
    images: [
      { alt: 'Plan view of a four-bed vegetable plan', seed: 'bed-plot-1' },
      { alt: 'Printed plan on a workbench', seed: 'printed-2' },
    ],
  },
  {
    slug: 'night-shift',
    title: 'Night Shift',
    discipline: 'Campaign',
    client: 'Meridian Rail',
    year: 2023,
    summary:
      'A campaign for late-night rail, photographed entirely between 11pm and 4am because that is when the service actually runs.',
    body:
      'Meridian wanted to sell the sleeper service to people who have never taken it. We shot the campaign across four nights on the line it serves, with no lighting rig beyond what the train already had.\n\nThe film is 60 seconds. It was cut for a 6-second bump and a poster series. Both use the same three frames.',
    status: 'published',
    accent: '#5b3a8c',
    seed: 'night-shift-2023',
    sort_order: 4,
    images: [
      { alt: 'Night platform with a train arriving', seed: 'platform-1' },
      { alt: 'Poster crop from the night-shift series', seed: 'poster-2' },
    ],
  },
  {
    slug: 'unfinished-draft',
    title: 'Unfinished Draft',
    discipline: 'Brand identity',
    client: 'Internal',
    year: 2026,
    summary: 'A draft entry. It must never be reachable from the public site.',
    body: 'This project is intentionally left unpublished so the acceptance test can prove that drafts are invisible to anonymous visitors.',
    status: 'draft',
    accent: '#999999',
    seed: 'unfinished-draft',
    sort_order: 99,
    images: [{ alt: 'Draft artwork', seed: 'draft-1' }],
  },
];

const SERVICES = [
  {
    title: 'Identity',
    description:
      'Marks, type systems, colour and the rules that keep them coherent across a print run, a fleet and a website.',
  },
  {
    title: 'Editorial',
    description:
      'Books, reports and long-form digital work, set on a grid that a production team can actually use.',
  },
  {
    title: 'Digital products',
    description:
      'Interfaces that hold up on a bad connection, in bad light, on the wrong device — usually fewer of them than planned.',
  },
  {
    title: 'Art direction',
    description:
      'Photography direction, casting and the shot list, for studios who need the images to look like one person took them.',
  },
];

const SETTINGS: Record<string, string> = {
  studio_name: 'Alden Rowe',
  studio_tagline: 'Design for things that have to last.',
  studio_email: 'studio@aldenrowe.example',
  studio_phone: '+1 555 0142',
  studio_address: '18 Wharf Lane, Port District',
  availability: 'Taking projects from Q2',
};

export async function seed(): Promise<void> {
  await withAdmin(ADMIN_CONNECTION_STRING, async (client) => {
    await client.query('TRUNCATE pf_project_images, pf_projects, pf_services, pf_site_settings RESTART IDENTITY CASCADE');
    await client.query('TRUNCATE pf_sessions, pf_owners CASCADE');

    const passwordHash = await hashPassword('DevOwner!2026');
    const owner = await client.query(
      `INSERT INTO pf_owners (email, password_hash, display_name, role)
       VALUES ($1, $2, $3, 'owner')
       RETURNING id`,
      ['owner@aldenrowe.test', passwordHash, 'Alden Rowe'],
    );
    const ownerId = owner.rows[0].id as string;

    await client.query(
      `INSERT INTO pf_owners (email, password_hash, display_name, role)
       VALUES ($1, $2, $3, 'editor')`,
      ['editor@aldenrowe.test', passwordHash, 'Studio Editor'],
    );

    for (const project of PROJECTS) {
      const inserted = await client.query(
        `INSERT INTO pf_projects
           (slug, title, discipline, client, year, summary, body, status, accent, seed, sort_order)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         RETURNING id`,
        [
          project.slug,
          project.title,
          project.discipline,
          project.client,
          project.year,
          project.summary,
          project.body,
          project.status,
          project.accent,
          project.seed,
          project.sort_order,
        ],
      );
      const projectId = inserted.rows[0].id as string;

      for (const [index, image] of project.images.entries()) {
        await client.query(
          `INSERT INTO pf_project_images (project_id, alt_text, seed, position)
           VALUES ($1,$2,$3,$4)`,
          [projectId, image.alt, image.seed, index],
        );
      }
    }

    for (const [index, service] of SERVICES.entries()) {
      await client.query(
        `INSERT INTO pf_services (title, description, position) VALUES ($1,$2,$3)`,
        [service.title, service.description, index],
      );
    }

    for (const [key, value] of Object.entries(SETTINGS)) {
      await client.query(
        `INSERT INTO pf_site_settings (key, value) VALUES ($1,$2)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
        [key, value],
      );
    }

    process.stdout.write(`seeded portfolio scenario (owner ${ownerId})\n`);
  });
}

if (process.argv[1]?.endsWith('seed.ts')) {
  seed()
    .then(() => process.exit(0))
    .catch((error) => {
      process.stderr.write(`seed failed: ${error instanceof Error ? error.message : error}\n`);
      process.exit(1);
    });
}
