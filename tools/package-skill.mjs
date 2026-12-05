import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeZip } from './lib/zip.mjs';

/**
 * Packages the skill folder into the release archive.
 *
 * The first archive was built with PowerShell's `Compress-Archive`, which
 * writes entry names with **backslashes** — the ZIP specification requires
 * forward slashes. On a Linux runner `unzip` flattens those entries into
 * single files whose names contain a backslash, so the release job's
 * `find /tmp/pkg -name validate-skill.mjs` finds nothing and CI fails. The
 * local CI runner caught it; this script fixes it at the source.
 *
 * The archive is also **reproducible**: every entry gets the same fixed
 * timestamp and the entries are written in sorted order, so two runs over the
 * same tree produce byte-identical archives.
 *
 *   node tools/package-skill.mjs
 */

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = path.join(ROOT, 'universal-premium-web-architect');
const OUTPUT = path.join(ROOT, 'universal-premium-web-architect-v1.1.0.zip');
const ROOT_NAME = 'universal-premium-web-architect';

if (!fs.existsSync(SOURCE)) {
  process.stderr.write(`missing source folder: ${SOURCE}\n`);
  process.exit(1);
}

const { files, bytes } = writeZip(SOURCE, OUTPUT, ROOT_NAME);

process.stdout.write(`packaged ${files} files -> ${path.basename(OUTPUT)} (${bytes} bytes)\n`);
process.stdout.write('entry names use forward slashes, and the archive is reproducible\n');
