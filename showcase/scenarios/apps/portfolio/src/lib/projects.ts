import { query, queryOne } from '@/db';

/**
 * Portfolio read model.
 *
 * Notice there is no `WHERE status = 'published'` anywhere in this file: the
 * published-only rule is a row level security policy, so a draft is invisible
 * to the public because the database refuses to return it — not because the
 * application remembered to filter it.
 */

export type Project = {
  id: string;
  slug: string;
  title: string;
  discipline: string;
  client: string;
  year: number;
  summary: string;
  body: string;
  status: 'draft' | 'published';
  accent: string;
  seed: string;
  sort_order: number;
};

export type ProjectImage = {
  id: string;
  project_id: string;
  alt_text: string;
  seed: string;
  position: number;
};

export type Service = {
  id: string;
  title: string;
  description: string;
};

export type SiteSetting = { key: string; value: string };

export async function listPublishedProjects(discipline?: string): Promise<Project[]> {
  const params: unknown[] = [];
  let sql = `SELECT id, slug, title, discipline, client, year, summary, body,
                    status, accent, seed, sort_order
             FROM pf_projects`;
  if (discipline) {
    params.push(discipline);
    sql += ` WHERE discipline = $1`;
  }
  sql += ` ORDER BY sort_order ASC, year DESC`;
  return query<Project>('pf_anon', sql, params);
}

export async function getPublishedProject(slug: string): Promise<Project | null> {
  return queryOne<Project>(
    'pf_anon',
    `SELECT id, slug, title, discipline, client, year, summary, body,
            status, accent, seed, sort_order
     FROM pf_projects
     WHERE slug = $1`,
    [slug],
  );
}

export async function listProjectImages(projectId: string): Promise<ProjectImage[]> {
  return query<ProjectImage>(
    'pf_anon',
    `SELECT id, project_id, alt_text, seed, position
     FROM pf_project_images
     WHERE project_id = $1
     ORDER BY position ASC`,
    [projectId],
  );
}

export async function listDisciplines(): Promise<string[]> {
  const rows = await query<{ discipline: string }>(
    'pf_anon',
    `SELECT DISTINCT discipline FROM pf_projects ORDER BY discipline ASC`,
  );
  return rows.map((row) => row.discipline);
}

export async function listServices(): Promise<Service[]> {
  return query<Service>(
    'pf_anon',
    `SELECT id, title, description FROM pf_services ORDER BY position ASC`,
  );
}

export async function getSettings(): Promise<Record<string, string>> {
  const rows = await query<SiteSetting>('pf_anon', `SELECT key, value FROM pf_site_settings`);
  return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}

/* -- staff surface ---------------------------------------------------------- */

export async function listAllProjects(): Promise<Project[]> {
  return query<Project>(
    'pf_staff',
    `SELECT id, slug, title, discipline, client, year, summary, body,
            status, accent, seed, sort_order
     FROM pf_projects
     ORDER BY sort_order ASC, year DESC`,
    [],
    { appRole: 'pf_staff' },
  );
}
