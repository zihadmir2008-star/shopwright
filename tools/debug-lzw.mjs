import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const OUT = path.join(process.cwd(), '.gif-debug');

// ---- copy of the encoder under test (kept identical to make-gif.mjs) -------
function lzwEncode(indices, minCodeSize) {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  let dict = new Map();

  const out = [];
  let bitBuffer = 0;
  let bitCount = 0;

  const emit = (code) => {
    bitBuffer |= code << bitCount;
    bitCount += codeSize;
    while (bitCount >= 8) {
      out.push(bitBuffer & 0xff);
      bitBuffer >>>= 8;
      bitCount -= 8;
    }
  };

  emit(clearCode);

  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const key = (prefix << 8) | k;
    const found = dict.get(key);
    if (found !== undefined) {
      prefix = found;
      continue;
    }
    emit(prefix);
    if (nextCode === 4096) {
      emit(clearCode);
      dict = new Map();
      nextCode = eoiCode + 1;
      codeSize = minCodeSize + 1;
    } else {
      dict.set(key, nextCode++);
      if (nextCode >= 1 << codeSize && codeSize < 12) codeSize++;
    }
    prefix = k;
  }

  emit(prefix);
  emit(eoiCode);
  if (bitCount > 0) out.push(bitBuffer & 0xff);
  return out;
}

function writeGif(filePath, indices, width, height, palette) {
  const chunks = [];
  const push = (arr) => chunks.push(Buffer.isBuffer(arr) ? arr : Buffer.from(arr));
  push([...'GIF89a'].map((c) => c.charCodeAt(0)));
  push([width & 0xff, (width >> 8) & 0xff, height & 0xff, (height >> 8) & 0xff]);
  push([0xf7, 0x00, 0x00]);
  const gct = Buffer.alloc(256 * 3);
  palette.forEach((p, i) => {
    gct[i * 3] = p[0];
    gct[i * 3 + 1] = p[1];
    gct[i * 3 + 2] = p[2];
  });
  push(gct);
  push([0x21, 0xf9, 0x04, 0x04, 0x0a, 0x00, 0x00, 0x00]);
  push([0x2c]);
  push([0, 0]); // left
  push([0, 0]); // top
  push([width & 0xff, (width >> 8) & 0xff]);
  push([height & 0xff, (height >> 8) & 0xff]);
  push([0x00]);
  const encoded = lzwEncode(indices, 8);
  push([8]);
  for (let i = 0; i < encoded.length; i += 255) {
    const slice = encoded.slice(i, i + 255);
    push([slice.length]);
    push(slice);
  }
  push([0x00]);
  push([0x3b]);
  fs.writeFileSync(filePath, Buffer.concat(chunks));
}

fs.mkdirSync(OUT, { recursive: true });

// Palette: index 0 = red, 1 = green, 2 = blue, rest black.
const palette = [
  [255, 0, 0],
  [0, 255, 0],
  [0, 0, 255],
];
while (palette.length < 256) palette.push([0, 0, 0]);

// Test 1: 4x4, all red.
const solid = new Uint8Array(16).fill(0);
writeGif(path.join(OUT, 'solid.gif'), solid, 4, 4, palette);

// Test 2: 4x4, a repeating pattern of 0,1,2.
const pattern = new Uint8Array([0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0]);
writeGif(path.join(OUT, 'pattern.gif'), pattern, 4, 4, palette);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 200, height: 200 } });

for (const name of ['solid', 'pattern']) {
  await page.goto(`file:///${path.join(OUT, `${name}.gif`).replace(/\\/g, '/')}`, {
    waitUntil: 'load',
  });
  const loaded = await page
    .waitForFunction(
      () => {
        const i = document.querySelector('img');
        return i && i.complete && i.naturalWidth > 0;
      },
      { timeout: 8000 },
    )
    .then(() => true)
    .catch(() => false);
  if (!loaded) {
    console.log(`${name}.gif -> FAILED TO DECODE`);
    continue;
  }
  const pixels = await page.evaluate(() => {
    const img = document.querySelector('img');
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    const out = [];
    for (let i = 0; i < d.length; i += 4) out.push(`${d[i]},${d[i + 1]},${d[i + 2]}`);
    return out;
  });
  console.log(`${name}.gif ->`, pixels.join(' | '));
}

await browser.close();
