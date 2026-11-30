import type { ReactNode } from 'react';

/**
 * Renders the plain-text CMS body stored in the `cms_pages` table.
 *
 * The body uses a deliberately small convention: `## ` starts a heading and
 * blank lines separate paragraphs. Nothing is ever passed through
 * dangerouslySetInnerHTML, so a compromised or careless content edit cannot
 * inject markup.
 */
export function CmsBody({ body }: { body: string }) {
  const blocks: ReactNode[] = [];
  const lines = body.split('\n');

  let paragraph: string[] = [];

  const flush = (key: string) => {
    if (paragraph.length === 0) return;
    blocks.push(
      <p key={key} className="mt-4 text-sm leading-relaxed text-ink-body">
        {paragraph.join(' ')}
      </p>,
    );
    paragraph = [];
  };

  lines.forEach((raw, index) => {
    const line = raw.trimEnd();

    if (line.trim() === '') {
      flush(`p-${index}`);
      return;
    }

    if (line.startsWith('## ')) {
      flush(`p-${index}`);
      blocks.push(
        <h2 key={`h-${index}`} className="mt-10 text-xl font-bold text-ink">
          {line.slice(3).trim()}
        </h2>,
      );
      return;
    }

    if (line.startsWith('# ')) {
      flush(`p-${index}`);
      blocks.push(
        <h2 key={`h-${index}`} className="mt-10 text-xl font-bold text-ink">
          {line.slice(2).trim()}
        </h2>,
      );
      return;
    }

    if (line.startsWith('- ') || line.startsWith('* ')) {
      flush(`p-${index}`);
      return;
    }

    paragraph.push(line.trim());
  });

  flush('p-end');

  return <div className="max-w-3xl">{blocks}</div>;
}

/** Renders a body that contains simple `- ` bullet lists as a real list. */
export function CmsBodyWithLists({ body }: { body: string }) {
  const lines = body.split('\n');
  const out: ReactNode[] = [];

  let heading: string | null = null;
  let bullets: string[] = [];
  let paragraph: string[] = [];

  const flushBullets = (key: string) => {
    if (bullets.length === 0) return;
    out.push(
      <ul key={key} className="mt-4 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink-body">
        {bullets.map((b, i) => (
          <li key={i}>{b}</li>
        ))}
      </ul>,
    );
    bullets = [];
  };

  const flushParagraph = (key: string) => {
    if (paragraph.length === 0) return;
    out.push(
      <p key={key} className="mt-4 text-sm leading-relaxed text-ink-body">
        {paragraph.join(' ')}
      </p>,
    );
    paragraph = [];
  };

  lines.forEach((raw, index) => {
    const line = raw.trim();
    if (line === '') {
      flushBullets(`ul-${index}`);
      flushParagraph(`p-${index}`);
      return;
    }
    if (line.startsWith('## ') || line.startsWith('# ')) {
      flushBullets(`ul-${index}`);
      flushParagraph(`p-${index}`);
      heading = line.replace(/^#+\s*/, '');
      out.push(
        <h2 key={`h-${index}`} className="mt-10 text-xl font-bold text-ink">
          {heading}
        </h2>,
      );
      return;
    }
    if (line.startsWith('- ') || line.startsWith('* ')) {
      flushParagraph(`p-${index}`);
      bullets.push(line.slice(2).trim());
      return;
    }
    flushBullets(`ul-${index}`);
    paragraph.push(line);
  });

  flushBullets('ul-end');
  flushParagraph('p-end');

  return <div className="max-w-3xl">{out}</div>;
}
