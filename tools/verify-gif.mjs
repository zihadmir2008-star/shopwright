/**
 * Round-trip verification for the generated GIF.
 *
 * Parses the GIF, LZW-decodes every frame independently of the encoder, and
 * compares each decoded frame against the manifest written by make-gif.mjs.
 * A matching fingerprint means the bytes on disk decode back to exactly the
 * pixels that were encoded.
 *
 *   node tools/verify-gif.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.argv[2] ?? path.join(process.cwd(), '..', '..'));
const MEDIA = path.join(ROOT, 'docs', 'media');
const GIF = path.join(MEDIA, 'workflow-animation.gif');
const MANIFEST = path.join(MEDIA, 'workflow-animation.manifest.json');

function hashBytes(bytes) {
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/* ------------------------------------------------------------------ */
/* GIF parser                                                          */
/* ------------------------------------------------------------------ */

function lzwDecode(data, minCodeSize, pixelCount) {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = 0;
  let dict = [];

  const reset = () => {
    dict = [];
    for (let i = 0; i < clearCode; i++) dict.push([i]);
    dict.push([]); // clear
    dict.push([]); // eoi
    nextCode = eoiCode + 1;
    codeSize = minCodeSize + 1;
  };
  reset();

  const out = new Uint8Array(pixelCount);
  let outPos = 0;
  let bitPos = 0;
  let prev = null;

  const readCode = () => {
    let code = 0;
    for (let i = 0; i < codeSize; i++) {
      const byte = data[bitPos >> 3] ?? 0;
      code |= ((byte >> (bitPos & 7)) & 1) << i;
      bitPos++;
    }
    return code;
  };

  while (outPos < pixelCount) {
    const code = readCode();
    if (code === clearCode) {
      reset();
      prev = null;
      continue;
    }
    if (code === eoiCode) break;

    let entry;
    if (code < nextCode && dict[code]) {
      entry = dict[code];
    } else if (code === nextCode && prev) {
      entry = prev.concat([prev[0]]);
    } else {
      throw new Error(`invalid code ${code} at bit ${bitPos} (nextCode ${nextCode})`);
    }

    for (const p of entry) out[outPos++] = p;

    if (prev) {
      dict[nextCode] = prev.concat([entry[0]]);
      nextCode++;
      if (nextCode >= 1 << codeSize && codeSize < 12) codeSize++;
    }
    prev = entry;
  }

  return out;
}

function parseGif(buffer) {
  if (buffer.subarray(0, 6).toString('latin1') !== 'GIF89a') throw new Error('not a GIF89a');

  const width = buffer.readUInt16LE(6);
  const height = buffer.readUInt16LE(8);
  const packed = buffer[10];
  const gctSize = 2 ** ((packed & 0x07) + 1);

  let pos = 13;
  const globalColourTable = buffer.subarray(pos, pos + gctSize * 3);
  pos += gctSize * 3;

  const frames = [];

  while (pos < buffer.length) {
    const marker = buffer[pos];

    if (marker === 0x21) {
      const label = buffer[pos + 1];
      pos += 2;
      if (label === 0xf9) {
        // Graphic control extension: size byte + `size` data bytes + terminator.
        const size = buffer[pos];
        pos += size + 2;
        continue;
      }
      while (buffer[pos] !== 0) pos += buffer[pos] + 1;
      pos++;
      continue;
    }

    if (marker === 0x2c) {
      const left = buffer.readUInt16LE(pos + 1);
      const top = buffer.readUInt16LE(pos + 3);
      const w = buffer.readUInt16LE(pos + 5);
      const h = buffer.readUInt16LE(pos + 7);
      const imgPacked = buffer[pos + 9];
      pos += 10;

      let localColourTable = null;
      if (imgPacked & 0x80) {
        const size = 2 ** ((imgPacked & 0x07) + 1);
        localColourTable = buffer.subarray(pos, pos + size * 3);
        pos += size * 3;
      }
      if (imgPacked & 0x40) throw new Error('interlaced GIFs are not supported');

      const minCodeSize = buffer[pos];
      pos++;

      const blocks = [];
      while (buffer[pos] !== 0) {
        const len = buffer[pos];
        blocks.push(buffer.subarray(pos + 1, pos + 1 + len));
        pos += len + 1;
      }
      pos++;

      const data = Buffer.concat(blocks);
      const indices = lzwDecode(data, minCodeSize, w * h);

      frames.push({ left, top, w, h, indices, colourTable: localColourTable });
      continue;
    }

    if (marker === 0x3b) break;
    throw new Error(`unexpected marker 0x${marker.toString(16)} at ${pos}`);
  }

  return { width, height, globalColourTable, frames };
}

/* ------------------------------------------------------------------ */
/* Verify                                                              */
/* ------------------------------------------------------------------ */

const manifest = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
const gif = parseGif(fs.readFileSync(GIF));

process.stdout.write(`GIF: ${gif.width}x${gif.height}, ${gif.frames.length} frames\n`);
process.stdout.write(`manifest: ${manifest.frames.length} frames\n`);

let failures = 0;

if (gif.frames.length !== manifest.frames.length) {
  process.stderr.write(
    `FAIL: frame count differs (gif ${gif.frames.length}, manifest ${manifest.frames.length})\n`,
  );
  failures++;
}

for (let i = 0; i < Math.min(gif.frames.length, manifest.frames.length); i++) {
  const decoded = gif.frames[i];
  const expected = manifest.frames[i];
  const hash = hashBytes(decoded.indices);

  const geometryOk =
    decoded.left === expected.left &&
    decoded.top === expected.top &&
    decoded.w === expected.w &&
    decoded.h === expected.h;
  const hashOk = hash === expected.hash;

  if (!geometryOk || !hashOk) {
    failures++;
    process.stderr.write(
      `FAIL frame ${i}: geometry ${geometryOk ? 'ok' : 'MISMATCH'} ` +
        `(gif ${decoded.left},${decoded.top},${decoded.w}x${decoded.h} vs ` +
        `expected ${expected.left},${expected.top},${expected.w}x${expected.h}), ` +
        `hash ${hash} vs ${expected.hash}\n`,
    );
  }
}

if (gif.frames[0].w !== gif.width || gif.frames[0].h !== gif.height) {
  process.stderr.write('FAIL: the first frame is not the full canvas\n');
  failures++;
}

const fingerprints = new Set(gif.frames.map((f) => hashBytes(f.indices)));
process.stdout.write(`distinct frame fingerprints: ${fingerprints.size}\n`);
if (fingerprints.size < 2) {
  process.stderr.write('FAIL: every frame is identical — the GIF does not animate\n');
  failures++;
}

const gct = gif.globalColourTable;
let brightest = 0;
for (let i = 0; i < gct.length; i += 3) {
  const lum = gct[i] * 0.299 + gct[i + 1] * 0.587 + gct[i + 2] * 0.114;
  if (lum > brightest) brightest = lum;
}
process.stdout.write(
  `palette entries: ${gct.length / 3}, brightest luminance: ${Math.round(brightest)}\n`,
);
if (brightest < 60) {
  process.stderr.write('FAIL: the palette has no bright colours\n');
  failures++;
}

const size = fs.statSync(GIF).size;
process.stdout.write(`file size: ${(size / 1024 / 1024).toFixed(2)} MB\n`);

if (failures) {
  process.stderr.write(`\n${failures} verification failure(s)\n`);
  process.exit(1);
}
process.stdout.write('\nGIF verified: every frame round-trips to the exact encoded pixels.\n');
