// Generates the app icons (an original puzzle-piece design) into public/icons.
// Run with `npm run icons`; outputs are committed.
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'public', 'icons');
await mkdir(out, { recursive: true });

// A single jigsaw piece in a 100x100 box: tabs on top and right, blank on the left.
const PIECE =
  'M22 30 H40 C44 30 45 27 43 24 C40 20 42 12 50 12 C58 12 60 20 57 24 C55 27 56 30 60 30 H78 V48 ' +
  'C78 52 81 53 84 51 C88 48 96 50 96 58 C96 66 88 68 84 65 C81 63 78 64 78 68 V86 H22 V68 ' +
  'C22 64 25 63 28 65 C32 68 40 66 40 58 C40 50 32 48 28 51 C25 53 22 52 22 48 Z';

function iconSvg({ size, padding, rounded }) {
  const s = size;
  const inner = s * (1 - padding * 2);
  const scale = inner / 100;
  const off = s * padding;
  const r = rounded ? s * 0.22 : 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb347"/><stop offset="1" stop-color="#ff6f61"/></linearGradient>
    <linearGradient id="pc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4fc3f7"/><stop offset="1" stop-color="#2a7fd4"/></linearGradient>
  </defs>
  <rect width="${s}" height="${s}" rx="${r}" fill="url(#bg)"/>
  <g transform="translate(${off + inner * 0.015} ${off + inner * 0.035}) scale(${scale})">
    <path d="${PIECE}" fill="#000" opacity="0.18" transform="translate(-9 1)"/>
  </g>
  <g transform="translate(${off} ${off}) scale(${scale})">
    <path transform="translate(-9 1)" d="${PIECE}" fill="url(#pc)" stroke="#ffffff" stroke-width="3" stroke-linejoin="round"/>
  </g>
</svg>`;
}

const outputs = [
  ['icon-192.png', 192, 0.1, false],
  ['icon-512.png', 512, 0.1, false],
  ['maskable-512.png', 512, 0.2, false],
  ['apple-touch-icon.png', 180, 0.12, false],
  ['favicon-32.png', 32, 0.04, true],
];
for (const [name, size, pad, rounded] of outputs) {
  await sharp(Buffer.from(iconSvg({ size, padding: pad, rounded })))
    .png()
    .toFile(join(out, name));
  console.log('wrote', name);
}
await writeFile(join(out, 'favicon.svg'), iconSvg({ size: 64, padding: 0.04, rounded: true }));
console.log('wrote favicon.svg');
