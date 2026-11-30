import fs from 'node:fs';

const file = process.argv[2];
const b = fs.readFileSync(file);
console.log(`file: ${file}  size: ${b.length}`);

const hex = (start, len) => {
  const slice = b.subarray(start, start + len);
  return Array.from(slice)
    .map((v, i) => `${(start + i).toString(16).padStart(4, '0')}:${v.toString(16).padStart(2, '0')}`)
    .join(' ');
};

console.log('header + LSD + first GCT bytes:');
console.log(hex(0, 32));
console.log('\nbytes around the end of the GCT / start of the image data:');
const gctEnd = 6 + 7 + 768;
console.log(`(GCT ends at ${gctEnd})`);
console.log(hex(gctEnd, 48));
console.log('\ntail:');
console.log(hex(Math.max(0, b.length - 24), 24));
