import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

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

// A fixed DOS timestamp (2026-01-01 00:00:00) keeps the archive reproducible.
const DOS_TIME = 0;
const DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c;
  }
  return table;
})();

function crc32(buffer) {
  let crc = -1;
  for (let i = 0; i < buffer.length; i += 1) {
    crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ -1) >>> 0;
}

function walk(dir, base = dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, base));
    else if (entry.isFile()) out.push({ full, name: path.relative(base, full).split(path.sep).join('/') });
  }
  return out;
}

if (!fs.existsSync(SOURCE)) {
  process.stderr.write(`missing source folder: ${SOURCE}\n`);
  process.exit(1);
}

const files = walk(SOURCE);
const localParts = [];
const centralParts = [];
let offset = 0;

for (const file of files) {
  const name = `universal-premium-web-architect/${file.name}`;
  const nameBytes = Buffer.from(name, 'utf8');
  const raw = fs.readFileSync(file.full);
  const deflated = zlib.deflateRawSync(raw, { level: 9 });
  const useDeflate = deflated.length < raw.length;
  const data = useDeflate ? deflated : raw;
  const method = useDeflate ? 8 : 0;
  const crc = crc32(raw);

  const localHeader = Buffer.alloc(30);
  localHeader.writeUInt32LE(0x04034b50, 0);
  localHeader.writeUInt16LE(20, 4);
  localHeader.writeUInt16LE(0, 6);
  localHeader.writeUInt16LE(method, 8);
  localHeader.writeUInt16LE(DOS_TIME, 10);
  localHeader.writeUInt16LE(DOS_DATE, 12);
  localHeader.writeUInt32LE(crc, 14);
  localHeader.writeUInt32LE(data.length, 18);
  localHeader.writeUInt32LE(raw.length, 22);
  localHeader.writeUInt16LE(nameBytes.length, 26);
  localHeader.writeUInt16LE(0, 28);

  localParts.push(localHeader, nameBytes, data);

  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(20, 4);
  central.writeUInt16LE(20, 6);
  central.writeUInt16LE(0, 8);
  central.writeUInt16LE(method, 10);
  central.writeUInt16LE(DOS_TIME, 12);
  central.writeUInt16LE(DOS_DATE, 14);
  central.writeUInt32LE(crc, 16);
  central.writeUInt32LE(data.length, 20);
  central.writeUInt32LE(raw.length, 24);
  central.writeUInt16LE(nameBytes.length, 28);
  central.writeUInt16LE(0, 30);
  central.writeUInt16LE(0, 32);
  central.writeUInt16LE(0, 34);
  central.writeUInt16LE(0, 36);
  central.writeUInt32LE(0, 38);
  central.writeUInt32LE(offset, 42);
  centralParts.push(central, nameBytes);

  offset += localHeader.length + nameBytes.length + data.length;
}

const centralBuffer = Buffer.concat(centralParts);
const eocd = Buffer.alloc(22);
eocd.writeUInt32LE(0x06054b50, 0);
eocd.writeUInt16LE(0, 4);
eocd.writeUInt16LE(0, 6);
eocd.writeUInt16LE(files.length, 8);
eocd.writeUInt16LE(files.length, 10);
eocd.writeUInt32LE(centralBuffer.length, 12);
eocd.writeUInt32LE(offset, 16);
eocd.writeUInt16LE(0, 20);

fs.writeFileSync(OUTPUT, Buffer.concat([...localParts, centralBuffer, eocd]));

process.stdout.write(
  `packaged ${files.length} files -> ${path.basename(OUTPUT)} (${fs.statSync(OUTPUT).size} bytes)\n`,
);
process.stdout.write('entry names use forward slashes, and the archive is reproducible\n');
