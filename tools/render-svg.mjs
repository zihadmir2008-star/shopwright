import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

/**
 * Rasterises an SVG to PNG.
 *
 * The architecture diagram is authored as SVG, and the PNG next to it is a
 * rendering of the same file. Editing the SVG without re-rendering leaves the
 * two saying different things, which is exactly the kind of drift the rest of
 * this repository works to avoid.
 *
 *   node tools/render-svg.mjs docs/media/architecture-diagram.svg
 *
 * sharp is resolved from the showcase's dependencies, so this needs no new
 * dependency of its own.
 */
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(ROOT, 'showcase', 'footwear-store', 'package.json'));
const sharp = require('sharp');

const target = process.argv[2];
if (!target) {
  process.stderr.write('usage: node tools/render-svg.mjs <file.svg>\n');
  process.exit(1);
}

const source = path.resolve(ROOT, target);
if (!fs.existsSync(source)) {
  process.stderr.write(`no such file: ${source}\n`);
  process.exit(1);
}

const png = source.replace(/\.svg$/i, '.png');

const svg = fs.readFileSync(source, 'utf8');
const width = Number(svg.match(/width="(\d+)"/)?.[1] ?? 0);
const height = Number(svg.match(/height="(\d+)"/)?.[1] ?? 0);

sharp(fs.readFileSync(source), { density: 72 })
  // Render at the size the SVG declares, so the PNG is the same diagram at the
  // same dimensions rather than a scaled-up one.
  .resize(width || undefined, height || undefined, { fit: 'fill' })
  .png()
  .toFile(png)
  .then((info) => {
    process.stdout.write(`rendered ${path.basename(png)} — ${info.width}x${info.height}, ${info.size} bytes\n`);
  })
  .catch((error) => {
    process.stderr.write(`${error.message}\n`);
    process.exit(1);
  });
