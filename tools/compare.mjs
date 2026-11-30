/**
 * Builds side-by-side composites and pixel-difference images from screenshots
 * that have already been captured.
 *
 *   node tools/compare.mjs [root]
 */
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

const ROOT = path.resolve(process.argv[2] ?? path.join(process.cwd(), '..', '..'));
const OUT = path.join(ROOT, 'validation', 'visual-comparisons');
const sideDir = path.join(OUT, 'side-by-side');
const diffDir = path.join(OUT, 'difference');
fs.mkdirSync(sideDir, { recursive: true });
fs.mkdirSync(diffDir, { recursive: true });

function compose(referenceFile, implementationFile, outFile) {
  const a = PNG.sync.read(fs.readFileSync(referenceFile));
  const b = PNG.sync.read(fs.readFileSync(implementationFile));

  const width = Math.max(a.width, b.width);
  const height = a.height + b.height;
  const canvas = new PNG({ width, height });
  PNG.bitblt(a, canvas, 0, 0, a.width, a.height, 0, 0);
  PNG.bitblt(b, canvas, 0, 0, b.width, b.height, 0, a.height);

  for (let x = 0; x < width; x++) {
    const idx = (a.height * width + x) * 4;
    canvas.data[idx] = 0;
    canvas.data[idx + 1] = 0;
    canvas.data[idx + 2] = 0;
    canvas.data[idx + 3] = 255;
  }

  fs.writeFileSync(outFile, PNG.sync.write(canvas));
}

function difference(referenceFile, implementationFile, outFile) {
  const a = PNG.sync.read(fs.readFileSync(referenceFile));
  const b = PNG.sync.read(fs.readFileSync(implementationFile));

  const width = Math.min(a.width, b.width);
  const height = Math.min(a.height, b.height);

  const croppedA = new PNG({ width, height });
  const croppedB = new PNG({ width, height });
  PNG.bitblt(a, croppedA, 0, 0, width, height, 0, 0);
  PNG.bitblt(b, croppedB, 0, 0, width, height, 0, 0);

  const diff = new PNG({ width, height });
  const changed = pixelmatch(croppedA.data, croppedB.data, diff.data, width, height, {
    threshold: 0.15,
    includeAA: false,
  });

  fs.writeFileSync(outFile, PNG.sync.write(diff));
  return { changed, total: width * height, percent: (changed / (width * height)) * 100 };
}

const refDir = path.join(OUT, 'reference');
const impDir = path.join(OUT, 'implementation');
const summary = [];

for (const file of fs.readdirSync(refDir).filter((f) => f.endsWith('.png'))) {
  const refFile = path.join(refDir, file);
  const impFile = path.join(impDir, file);
  if (!fs.existsSync(impFile)) {
    summary.push({ file, error: 'no implementation capture' });
    continue;
  }
  try {
    compose(refFile, impFile, path.join(sideDir, file));
    const d = difference(refFile, impFile, path.join(diffDir, file));
    summary.push({
      file,
      changedPixels: d.changed,
      totalPixels: d.total,
      changedPercent: Number(d.percent.toFixed(2)),
    });
    process.stdout.write(`${file}: ${d.percent.toFixed(2)}% changed\n`);
  } catch (error) {
    summary.push({ file, error: error instanceof Error ? error.message : String(error) });
    process.stderr.write(`${file}: ERROR ${error.message}\n`);
  }
}

fs.writeFileSync(
  path.join(OUT, 'pixel-diff-summary.json'),
  JSON.stringify({ generatedAt: new Date().toISOString(), summary }, null, 2),
);
process.stdout.write(`\n${summary.length} pairs compared\n`);
