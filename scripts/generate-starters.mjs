// Generates the original starter pictures for catalog/ from procedural SVG.
// Run once with `npm run starters`; the output is committed, so this is only
// needed if you want to regenerate or tweak the starter set.
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'catalog');

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
const f = (n) => n.toFixed(1);

function svg(w, h, body, defs = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs}</defs>${body}</svg>`;
}

// ---------- Animals ----------

function fox() {
  const w = 1600,
    h = 1200,
    r = rng(11);
  let b = `<rect width="${w}" height="${h}" fill="url(#sky)"/>`;
  b += `<circle cx="1280" cy="260" r="130" fill="#ffd66b"/><circle cx="1280" cy="260" r="180" fill="#ffd66b" opacity="0.25"/>`;
  // clouds
  for (let i = 0; i < 5; i++) {
    const cx = 150 + i * 300 + r() * 80,
      cy = 120 + r() * 160;
    b += `<g fill="#fff" opacity="0.85"><ellipse cx="${f(cx)}" cy="${f(cy)}" rx="90" ry="38"/><ellipse cx="${f(cx + 60)}" cy="${f(cy - 22)}" rx="60" ry="40"/><ellipse cx="${f(cx - 55)}" cy="${f(cy - 10)}" rx="50" ry="30"/></g>`;
  }
  b += `<path d="M0 640 Q400 540 800 620 T1600 600 V1200 H0Z" fill="#8fd17a"/>`;
  b += `<path d="M0 760 Q500 660 900 760 T1600 740 V1200 H0Z" fill="#5fb85a"/>`;
  // flowers and grass
  for (let i = 0; i < 260; i++) {
    const x = r() * w,
      y = 700 + r() * 500;
    if (r() < 0.6) {
      b += `<path d="M${f(x)} ${f(y)} q${f(r() * 10 - 5)} -26 ${f(r() * 16 - 8)} -40" stroke="#3e8f43" stroke-width="4" fill="none"/>`;
    } else {
      const c = pick(r, ['#ff6f91', '#ffd23f', '#ffffff', '#b28dff', '#ff9a3c']);
      b += `<g transform="translate(${f(x)} ${f(y)})">${[0, 72, 144, 216, 288].map((a) => `<ellipse rx="7" ry="13" cy="-11" fill="${c}" transform="rotate(${a})"/>`).join('')}<circle r="6" fill="#ffb000"/></g>`;
    }
  }
  // fox (geometric)
  b += `<g transform="translate(560 430)">
    <path d="M330 470 Q520 520 560 330 Q600 200 520 160 Q560 330 380 380Z" fill="#e8742c"/>
    <path d="M520 160 Q600 200 560 330 Q545 260 505 230Z" fill="#fff4e6"/>
    <path d="M120 300 Q140 520 330 520 Q470 520 450 360 Q430 250 300 230 Q160 230 120 300Z" fill="#f08a3c"/>
    <path d="M250 330 Q300 520 330 520 Q260 520 210 470Z" fill="#fff4e6"/>
    <path d="M30 40 L110 170 L60 210Z" fill="#e8742c"/><path d="M250 40 L190 170 L250 200Z" fill="#e8742c"/>
    <path d="M50 70 L100 165 L70 185Z" fill="#5a2d1a"/><path d="M240 70 L200 165 L240 180Z" fill="#5a2d1a"/>
    <path d="M20 180 Q140 100 270 180 Q250 280 140 330 Q40 280 20 180Z" fill="#f08a3c"/>
    <path d="M20 180 Q80 260 140 330 Q60 300 20 180Z" fill="#fff4e6"/><path d="M270 180 Q210 260 140 330 Q220 300 270 180Z" fill="#fff4e6"/>
    <circle cx="95" cy="215" r="14" fill="#2b1a12"/><circle cx="190" cy="215" r="14" fill="#2b1a12"/>
    <circle cx="100" cy="210" r="4" fill="#fff"/><circle cx="195" cy="210" r="4" fill="#fff"/>
    <ellipse cx="142" cy="300" rx="16" ry="11" fill="#2b1a12"/>
    <path d="M160 500 v60 h30 v-60Z M280 500 v60 h30 v-60Z" fill="#5a2d1a"/>
  </g>`;
  b += `<g opacity="0.9">${Array.from({ length: 7 }, (_, i) => `<path d="M${200 + i * 30} ${300 + (i % 2) * 20} q12 -14 24 0 q12 -14 24 0" stroke="#3b3b58" stroke-width="5" fill="none"/>`).join('')}</g>`;
  const defs = `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc8ff"/><stop offset="1" stop-color="#d9f1ff"/></linearGradient>`;
  return { w, h, svg: svg(w, h, b, defs) };
}

function owl() {
  const w = 1200,
    h = 1600,
    r = rng(22);
  let b = `<rect width="${w}" height="${h}" fill="url(#night)"/>`;
  for (let i = 0; i < 220; i++) {
    const x = r() * w,
      y = r() * 1000,
      s = r() * 3 + 1;
    b += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(s)}" fill="#fff" opacity="${f(0.4 + r() * 0.6)}"/>`;
  }
  b += `<circle cx="900" cy="260" r="150" fill="#fff6c9"/><circle cx="850" cy="230" r="26" fill="#efe2a6"/><circle cx="950" cy="320" r="18" fill="#efe2a6"/><circle cx="880" cy="330" r="12" fill="#efe2a6"/>`;
  b += `<path d="M0 1250 Q300 1150 600 1250 T1200 1220 V1600 H0Z" fill="#1d3557"/>`;
  b += `<path d="M0 1380 Q400 1290 800 1380 T1200 1360 V1600 H0Z" fill="#14294a"/>`;
  // pine trees
  for (let i = 0; i < 14; i++) {
    const x = r() * w,
      y = 1250 + r() * 250,
      s = 0.6 + r() * 0.8;
    b += `<g transform="translate(${f(x)} ${f(y)}) scale(${f(s)})" fill="#0f2238"><path d="M0 -220 L70 -60 H30 L90 40 H-90 L-30 -60 H-70Z"/><rect x="-10" y="40" width="20" height="40" fill="#3a2a1e"/></g>`;
  }
  // branch
  b += `<path d="M-20 1060 Q400 1000 1220 1080 L1220 1120 Q400 1050 -20 1110Z" fill="#6b4226"/>`;
  b += `<path d="M900 1070 q60 -80 160 -90 q-70 30 -120 100Z" fill="#6b4226"/>`;
  for (let i = 0; i < 6; i++) {
    const x = 120 + i * 190;
    b += `<ellipse cx="${x}" cy="${1040 - (i % 2) * 20}" rx="40" ry="16" fill="#4f9d69" transform="rotate(${-20 + i * 8} ${x} 1040)"/>`;
  }
  // owl
  b += `<g transform="translate(600 760)">
    <ellipse cx="0" cy="80" rx="250" ry="290" fill="#8c5a3c"/>
    <ellipse cx="0" cy="150" rx="170" ry="200" fill="#e9c891"/>
    ${Array.from({ length: 4 }, (_, row) => Array.from({ length: 5 }, (_, c) => `<path d="M${-120 + c * 60} ${70 + row * 60} q30 30 60 0" stroke="#b98e5a" stroke-width="7" fill="none"/>`).join('')).join('')}
    <path d="M-240 -120 L-170 -260 L-110 -150Z M240 -120 L170 -260 L110 -150Z" fill="#8c5a3c"/>
    <circle cx="-100" cy="-90" r="95" fill="#f6e7c8"/><circle cx="100" cy="-90" r="95" fill="#f6e7c8"/>
    <circle cx="-100" cy="-90" r="60" fill="#ffb627"/><circle cx="100" cy="-90" r="60" fill="#ffb627"/>
    <circle cx="-100" cy="-90" r="32" fill="#1b1b1b"/><circle cx="100" cy="-90" r="32" fill="#1b1b1b"/>
    <circle cx="-88" cy="-102" r="10" fill="#fff"/><circle cx="112" cy="-102" r="10" fill="#fff"/>
    <path d="M-25 -20 L25 -20 L0 30Z" fill="#f28c28"/>
    <path d="M-250 40 Q-330 200 -200 330 Q-230 180 -180 60Z M250 40 Q330 200 200 330 Q230 180 180 60Z" fill="#6e4329"/>
    <path d="M-80 360 l-20 30 M-60 362 l0 34 M-40 360 l20 30 M40 360 l-20 30 M60 362 l0 34 M80 360 l20 30" stroke="#f28c28" stroke-width="10" stroke-linecap="round"/>
  </g>`;
  const defs = `<linearGradient id="night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1a3a"/><stop offset="0.7" stop-color="#2d4a8a"/><stop offset="1" stop-color="#5470b0"/></linearGradient>`;
  return { w, h, svg: svg(w, h, b, defs) };
}

function whale() {
  const w = 1920,
    h = 1080,
    r = rng(33);
  let b = `<rect width="${w}" height="${h}" fill="url(#sea)"/>`;
  b += `<rect width="${w}" height="380" fill="url(#sky2)"/>`;
  b += `<circle cx="300" cy="170" r="90" fill="#fff3b0"/>`;
  for (let i = 0; i < 4; i++) {
    const cx = 700 + i * 340,
      cy = 90 + r() * 120;
    b += `<g fill="#fff"><ellipse cx="${f(cx)}" cy="${f(cy)}" rx="110" ry="34"/><ellipse cx="${f(cx + 50)}" cy="${f(cy - 25)}" rx="70" ry="38"/></g>`;
  }
  // sailboat
  b += `<g transform="translate(1550 330)"><path d="M-90 0 H90 L60 40 H-60Z" fill="#c0392b"/><path d="M0 -10 V-180 L90 -20Z" fill="#fff"/><path d="M-6 -10 V-150 L-80 -20Z" fill="#ffe08a"/></g>`;
  // waves rows
  for (let row = 0; row < 12; row++) {
    const y = 390 + row * 60;
    let d = `M0 ${y}`;
    for (let x = 0; x <= w; x += 80) d += ` q20 -14 40 0 q20 14 40 0`;
    b += `<path d="${d}" stroke="#ffffff" stroke-opacity="${f(0.15 + 0.03 * row)}" stroke-width="4" fill="none" transform="translate(${(row % 2) * 40} 0)"/>`;
  }
  // bubbles & fish
  for (let i = 0; i < 40; i++)
    b += `<circle cx="${f(r() * w)}" cy="${f(600 + r() * 480)}" r="${f(4 + r() * 10)}" fill="none" stroke="#d6f3ff" stroke-width="3" opacity="0.7"/>`;
  for (let i = 0; i < 12; i++) {
    const x = r() * w,
      y = 820 + r() * 220,
      c = pick(r, ['#ffb703', '#fb8500', '#ff5d8f', '#8ecae6']);
    b += `<g transform="translate(${f(x)} ${f(y)})"><ellipse rx="34" ry="18" fill="${c}"/><path d="M30 0 L60 -18 L60 18Z" fill="${c}"/><circle cx="-18" cy="-4" r="4" fill="#222"/></g>`;
  }
  // whale
  b += `<g transform="translate(820 640)">
    <path d="M-420 0 Q-380 -200 -40 -210 Q300 -210 420 -60 Q520 -120 600 -230 Q620 -110 560 -20 Q640 20 660 120 Q560 40 470 60 Q380 200 0 200 Q-400 200 -420 0Z" fill="#3a6ea5"/>
    <path d="M-400 40 Q-300 190 0 190 Q300 190 400 70 Q200 120 -100 110 Q-300 100 -400 40Z" fill="#cfe8ff"/>
    ${Array.from({ length: 7 }, (_, i) => `<path d="M${-300 + i * 80} 110 q10 40 0 70" stroke="#9cc3e6" stroke-width="6" fill="none"/>`).join('')}
    <circle cx="-260" cy="-30" r="20" fill="#1b2a41"/><circle cx="-254" cy="-36" r="6" fill="#fff"/>
    <path d="M-60 80 Q40 180 120 90 Q40 120 -60 80Z" fill="#2c5a88"/>
    <path d="M-180 -210 q-20 -80 -60 -110 M-180 -210 q10 -90 50 -120 M-180 -210 q-60 -60 -120 -60" stroke="#bfe6ff" stroke-width="12" fill="none" stroke-linecap="round"/>
  </g>`;
  const defs = `<linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f9bd6"/><stop offset="1" stop-color="#0b3c6b"/></linearGradient><linearGradient id="sky2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcf99"/><stop offset="1" stop-color="#ffe9d1"/></linearGradient>`;
  return { w, h, svg: svg(w, h, b, defs) };
}

// ---------- Landscapes ----------

function mountains() {
  const w = 1800,
    h = 1200,
    r = rng(44);
  let b = `<rect width="${w}" height="${h}" fill="url(#dusk)"/>`;
  b += `<circle cx="900" cy="560" r="170" fill="#ffd27a"/>`;
  const layers = ['#6b4a8f', '#583c7a', '#463066', '#352451'];
  layers.forEach((c, i) => {
    let d = `M0 ${700 - i * 10}`;
    let x = 0;
    while (x < w) {
      const nx = x + 80 + r() * 160;
      const y = 380 + i * 70 + r() * 200;
      d += ` L${f(nx - (nx - x) / 2)} ${f(y)} L${f(nx)} ${f(560 + i * 50 + r() * 60)}`;
      x = nx;
    }
    d += ` V${h} H0Z`;
    b += `<path d="${d}" fill="${c}"/>`;
    if (i === 0) {
      // snowy peaks hint
      b += `<path d="${d}" fill="none" stroke="#f3e9ff" stroke-width="5" opacity="0.5"/>`;
    }
  });
  // lake with reflection
  b += `<rect y="820" width="${w}" height="380" fill="url(#lake)"/>`;
  for (let i = 0; i < 40; i++) {
    const y = 840 + r() * 340,
      x = 600 + r() * 600,
      l = 40 + r() * 160;
    b += `<rect x="${f(x)}" y="${f(y)}" width="${f(l)}" height="5" rx="2" fill="#ffd27a" opacity="${f(0.3 + r() * 0.4)}"/>`;
  }
  // trees silhouettes
  for (let i = 0; i < 36; i++) {
    const x = r() * w,
      s = 0.5 + r() * 0.7;
    if (x > 650 && x < 1150) continue;
    b += `<g transform="translate(${f(x)} 840) scale(${f(s)})" fill="#1d1430"><path d="M0 -200 L50 -80 H25 L70 0 H-70 L-25 -80 H-50Z"/></g>`;
  }
  for (let i = 0; i < 9; i++) {
    const x = 200 + r() * 1400,
      y = 120 + r() * 220;
    b += `<path d="M${f(x)} ${f(y)} q10 -10 20 0 q10 -10 20 0" stroke="#2d1f45" stroke-width="4" fill="none"/>`;
  }
  const defs = `<linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7e5f"/><stop offset="0.5" stop-color="#feb47b"/><stop offset="1" stop-color="#ffd9a0"/></linearGradient><linearGradient id="lake" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a3a78"/><stop offset="1" stop-color="#21183d"/></linearGradient>`;
  return { w, h, svg: svg(w, h, b, defs) };
}

function balloons() {
  const w = 1200,
    h = 1600,
    r = rng(55);
  let b = `<rect width="${w}" height="${h}" fill="url(#morning)"/>`;
  for (let i = 0; i < 6; i++) {
    const cx = r() * w,
      cy = 200 + r() * 800;
    b += `<g fill="#fff" opacity="0.8"><ellipse cx="${f(cx)}" cy="${f(cy)}" rx="120" ry="34"/><ellipse cx="${f(cx + 50)}" cy="${f(cy - 20)}" rx="70" ry="34"/></g>`;
  }
  const hills = ['#a8d672', '#7cc05a', '#58a24a', '#3f8a3d'];
  hills.forEach((c, i) => {
    const y = 1150 + i * 110;
    b += `<path d="M0 ${y} Q${f(300 + r() * 200)} ${y - 120} ${f(600)} ${y} T1200 ${y - 30} V1600 H0Z" fill="${c}"/>`;
  });
  // fields stripes
  for (let i = 0; i < 18; i++) {
    const y = 1300 + i * 18;
    b += `<path d="M0 ${y} Q600 ${y - 50} 1200 ${y}" stroke="#ffffff" stroke-opacity="0.12" stroke-width="5" fill="none"/>`;
  }
  const palettes = [
    ['#e63946', '#ffd166'],
    ['#118ab2', '#ffffff'],
    ['#8338ec', '#ffbe0b'],
    ['#06d6a0', '#ef476f'],
    ['#fb5607', '#3a86ff'],
    ['#ff006e', '#ffffff'],
  ];
  const spots = [
    [350, 520, 1.25],
    [820, 380, 1],
    [640, 900, 0.8],
    [220, 1050, 0.55],
    [980, 860, 0.6],
    [520, 220, 0.45],
  ];
  spots.forEach(([x, y, s], i) => {
    const [a, c] = palettes[i];
    let stripes = '';
    for (let k = -3; k <= 3; k++) {
      stripes += `<path d="M${k * 30} -160 Q${k * 52} -40 ${k * 22} 80 L${k * 22 + 15} 80 Q${k * 52 + 15} -40 ${k * 30 + 15} -160Z" fill="${k % 2 ? a : c}"/>`;
    }
    b += `<g transform="translate(${x} ${y}) scale(${s})">
      <clipPath id="bc${i}"><path d="M0 -180 C130 -180 160 -60 110 20 C80 70 40 90 30 110 H-30 C-40 90 -80 70 -110 20 C-160 -60 -130 -180 0 -180Z"/></clipPath>
      <path d="M0 -180 C130 -180 160 -60 110 20 C80 70 40 90 30 110 H-30 C-40 90 -80 70 -110 20 C-160 -60 -130 -180 0 -180Z" fill="${a}"/>
      <g clip-path="url(#bc${i})">${stripes}</g>
      <path d="M-28 110 L-22 160 M28 110 L22 160" stroke="#5b3a29" stroke-width="4"/>
      <rect x="-26" y="158" width="52" height="40" rx="6" fill="#a0522d"/><rect x="-26" y="158" width="52" height="10" fill="#7a3e22"/>
    </g>`;
  });
  const defs = `<linearGradient id="morning" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#89c9ff"/><stop offset="0.8" stop-color="#fde2c4"/></linearGradient>`;
  return { w, h, svg: svg(w, h, b, defs) };
}

function village() {
  const w = 1600,
    h = 1200,
    r = rng(66);
  let b = `<rect width="${w}" height="${h}" fill="#bfe9ff"/>`;
  b += `<circle cx="1350" cy="170" r="100" fill="#ffe066"/>`;
  b += `<rect y="560" width="${w}" height="640" fill="url(#water)"/>`;
  for (let i = 0; i < 60; i++) {
    const x = r() * w,
      y = 580 + r() * 600;
    b += `<path d="M${f(x)} ${f(y)} q15 -8 30 0" stroke="#fff" stroke-width="4" fill="none" opacity="0.5"/>`;
  }
  b += `<path d="M-50 1200 L-50 600 Q300 380 700 560 Q900 650 1000 1200Z" fill="#e9c46a"/>`;
  b += `<path d="M-50 1200 L-50 700 Q300 520 650 640 Q850 720 900 1200Z" fill="#d4a373"/>`;
  const colors = [
    '#e76f51',
    '#2a9d8f',
    '#f4a261',
    '#ffffff',
    '#457b9d',
    '#e9c46a',
    '#ff8fab',
    '#90be6d',
  ];
  const roofs = ['#9c2c1f', '#264653', '#7f4f24', '#3d405b'];
  const houses = [];
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i < 6; i++) {
      const x = 40 + i * 120 + row * 18 + r() * 30;
      const y = 560 + row * 120 - i * 18 + r() * 20;
      if (x > 820 - row * 20) continue;
      houses.push([x, y]);
    }
  }
  houses.sort((a, c) => a[1] - c[1]);
  for (const [x, y] of houses) {
    const hw = 90 + r() * 30,
      hh = 80 + r() * 40,
      c = pick(r, colors),
      rf = pick(r, roofs);
    b += `<g transform="translate(${f(x)} ${f(y)})"><rect width="${f(hw)}" height="${f(hh)}" fill="${c}" stroke="#00000022" stroke-width="2"/><path d="M-8 0 L${f(hw / 2)} -50 L${f(hw + 8)} 0Z" fill="${rf}"/>`;
    b += `<rect x="${f(hw * 0.15)}" y="${f(hh * 0.25)}" width="18" height="22" fill="#a8dadc" stroke="#fff" stroke-width="3"/><rect x="${f(hw * 0.6)}" y="${f(hh * 0.25)}" width="18" height="22" fill="#a8dadc" stroke="#fff" stroke-width="3"/>`;
    b += `<rect x="${f(hw * 0.4)}" y="${f(hh - 36)}" width="20" height="36" fill="#6d4c41"/></g>`;
  }
  // lighthouse
  b += `<g transform="translate(1260 520)"><path d="M-40 0 L-28 -260 H28 L40 0Z" fill="#fff"/><path d="M-36 -60 H36 L38 -100 H-38Z M-31 -170 H31 L33 -210 H-33Z" fill="#e63946"/><rect x="-34" y="-300" width="68" height="40" fill="#ffd166"/><path d="M-44 -300 L0 -340 L44 -300Z" fill="#e63946"/><path d="M-50 0 H50 V30 H-50Z" fill="#6c757d"/></g>`;
  // boats
  for (let i = 0; i < 4; i++) {
    const x = 1000 + i * 150 + r() * 40,
      y = 760 + r() * 300,
      c = pick(r, ['#e63946', '#ffb703', '#219ebc', '#ffffff']);
    b += `<g transform="translate(${f(x)} ${f(y)})"><path d="M-60 0 H60 L40 28 H-40Z" fill="${c}" stroke="#333" stroke-width="2"/><path d="M0 0 V-90 L50 -10Z" fill="#fff" stroke="#bbb" stroke-width="2"/></g>`;
  }
  for (let i = 0; i < 6; i++)
    b += `<path d="M${200 + i * 150} ${120 + (i % 3) * 30} q12 -12 24 0 q12 -12 24 0" stroke="#3a3a3a" stroke-width="4" fill="none"/>`;
  const defs = `<linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#48cae4"/><stop offset="1" stop-color="#0077b6"/></linearGradient>`;
  return { w, h, svg: svg(w, h, b, defs) };
}

// ---------- Patterns ----------

function tiles() {
  const w = 1500,
    h = 1500,
    r = rng(77);
  const pal = [
    '#ef476f',
    '#ffd166',
    '#06d6a0',
    '#118ab2',
    '#073b4c',
    '#f78c6b',
    '#9b5de5',
    '#fefae0',
  ];
  let b = `<rect width="${w}" height="${h}" fill="#fefae0"/>`;
  const n = 10,
    s = w / n;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const px = x * s,
        py = y * s;
      const bg = pick(r, pal);
      let fg = pick(r, pal);
      if (fg === bg) fg = pal[(pal.indexOf(bg) + 3) % pal.length];
      b += `<rect x="${f(px)}" y="${f(py)}" width="${f(s)}" height="${f(s)}" fill="${bg}"/>`;
      const t = Math.floor(r() * 5);
      const cx = px + s / 2,
        cy = py + s / 2;
      if (t === 0) b += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(s * 0.32)}" fill="${fg}"/>`;
      else if (t === 1)
        b += `<path d="M${f(px)} ${f(py)} A${f(s)} ${f(s)} 0 0 1 ${f(px + s)} ${f(py + s)} L${f(px)} ${f(py + s)}Z" fill="${fg}" transform="rotate(${Math.floor(r() * 4) * 90} ${f(cx)} ${f(cy)})"/>`;
      else if (t === 2)
        b += `<path d="M${f(px)} ${f(py + s)} L${f(cx)} ${f(py)} L${f(px + s)} ${f(py + s)}Z" fill="${fg}" transform="rotate(${Math.floor(r() * 4) * 90} ${f(cx)} ${f(cy)})"/>`;
      else if (t === 3)
        b += `<rect x="${f(px + s * 0.2)}" y="${f(py + s * 0.2)}" width="${f(s * 0.6)}" height="${f(s * 0.6)}" fill="${fg}" transform="rotate(45 ${f(cx)} ${f(cy)})"/>`;
      else
        b += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(s * 0.36)}" fill="none" stroke="${fg}" stroke-width="${f(s * 0.12)}"/><circle cx="${f(cx)}" cy="${f(cy)}" r="${f(s * 0.1)}" fill="${fg}"/>`;
    }
  return { w, h, svg: svg(w, h, b) };
}

function bubbles() {
  const w = 1600,
    h = 1280,
    r = rng(88);
  const pal = [
    '#ff595e',
    '#ffca3a',
    '#8ac926',
    '#1982c4',
    '#6a4c93',
    '#ff924c',
    '#52a675',
    '#4267ac',
  ];
  let b = `<rect width="${w}" height="${h}" fill="#20123a"/>`;
  const circles = [];
  for (let tries = 0; tries < 6000 && circles.length < 170; tries++) {
    const x = r() * w,
      y = r() * h,
      rad = 18 + r() * 110;
    if (circles.every(([cx, cy, cr]) => Math.hypot(cx - x, cy - y) > cr + rad + 6))
      circles.push([x, y, rad]);
  }
  for (const [x, y, rad] of circles) {
    const rings = Math.max(1, Math.floor(rad / 18));
    for (let k = 0; k < rings; k++) {
      b += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rad * (1 - k / rings))}" fill="${pick(r, pal)}"/>`;
    }
  }
  return { w, h, svg: svg(w, h, b) };
}

// ---------- Puppies & Dollhouses ----------
// Original characters: round, friendly puppies and a bunny family.

const PUPS = {
  golden: { body: '#eab56b', shade: '#d49a4e', light: '#fff1da', ear: '#b9752f' },
  spotty: { body: '#fbf9f4', shade: '#e6e0d6', light: '#ffffff', ear: '#3a2c24', spot: '#3a2c24' },
  cocoa: { body: '#8d5b3c', shade: '#764a30', light: '#e4bf96', ear: '#5b3822' },
  patch: { body: '#fff6ea', shade: '#ebdfcd', light: '#ffffff', ear: '#c27b3c', patch: '#c27b3c' },
};

/** A sitting puppy, about 260 units tall at s = 1, anchored at its middle. */
function puppy({
  x,
  y,
  s = 1,
  p,
  tilt = 0,
  tongue = true,
  collar = '#e5484d',
  hat = null,
  tail = true,
}) {
  const mirror = (shape) => `${shape}<g transform="scale(-1 1)">${shape}</g>`;
  let g = `<g transform="translate(${f(x)} ${f(y)}) scale(${s})">`;
  g += `<ellipse cx="0" cy="152" rx="100" ry="16" fill="#000" opacity="0.13"/>`;
  if (tail)
    g += `<path d="M58 118 Q128 98 112 34" stroke="${p.body}" stroke-width="22" fill="none" stroke-linecap="round"/>`;
  g += `<path d="M-74 142 Q-88 40 -40 8 Q0 -6 40 8 Q88 40 74 142Z" fill="${p.body}"/>`;
  g += `<ellipse cx="0" cy="96" rx="38" ry="48" fill="${p.light}"/>`;
  if (p.spot)
    g += `<g fill="${p.spot}"><ellipse cx="-50" cy="74" rx="13" ry="16"/><ellipse cx="52" cy="58" rx="10" ry="12"/><ellipse cx="40" cy="116" rx="8" ry="9"/></g>`;
  g += mirror(`<ellipse cx="-60" cy="126" rx="32" ry="26" fill="${p.shade}"/>`);
  g += mirror(`<ellipse cx="-28" cy="143" rx="25" ry="15" fill="${p.light}"/>`);
  g += mirror(
    `<path d="M-36 138 v10 M-28 137 v11 M-20 138 v10" stroke="${p.shade}" stroke-width="3" stroke-linecap="round"/>`,
  );
  g += `<path d="M-46 16 Q0 42 46 16" stroke="${collar}" stroke-width="13" fill="none" stroke-linecap="round"/>`;
  g += `<circle cx="0" cy="40" r="10" fill="#ffd23f" stroke="#d4a017" stroke-width="2.5"/>`;
  // head
  g += `<g transform="rotate(${tilt} 0 -40)">`;
  g += `<path d="M-64 -40 Q-64 -114 0 -114 Q64 -114 64 -40 Q64 12 0 14 Q-64 12 -64 -40Z" fill="${p.body}"/>`;
  if (p.patch) g += `<ellipse cx="26" cy="-54" rx="22" ry="24" fill="${p.patch}"/>`;
  if (p.spot)
    g += `<g fill="${p.spot}"><circle cx="-30" cy="-92" r="8"/><circle cx="36" cy="-86" r="6"/><circle cx="-44" cy="-64" r="4"/></g>`;
  g += `<ellipse cx="0" cy="-12" rx="35" ry="26" fill="${p.light}"/>`;
  if (tongue) g += `<path d="M-8 0 Q0 24 8 0Z" fill="#ff7b9c"/>`;
  g += `<path d="M0 -14 v9 M-15 -1 Q-7 8 0 -5 Q7 8 15 -1" stroke="#2b1d16" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  g += `<path d="M-14 -28 Q0 -37 14 -28 Q14 -15 0 -13 Q-14 -15 -14 -28Z" fill="#2b1d16"/>`;
  g += `<ellipse cx="-5" cy="-28" rx="4" ry="2.5" fill="#fff" opacity="0.7"/>`;
  g += mirror(
    `<circle cx="-25" cy="-52" r="10.5" fill="#2b1d16"/><circle cx="-21.5" cy="-56" r="3.8" fill="#fff"/><ellipse cx="-42" cy="-22" rx="9" ry="6" fill="#ff8fa3" opacity="0.5"/>`,
  );
  g += `<path d="M-50 -98 Q-98 -92 -90 -30 Q-86 6 -63 0 Q-53 -42 -40 -90Z" fill="${p.ear}"/>`;
  g += `<path d="M50 -98 Q98 -92 90 -30 Q86 6 63 0 Q53 -42 40 -90Z" fill="${p.ear}"/>`;
  if (hat) {
    g += `<g transform="translate(14 -106) rotate(14)"><path d="M-30 4 L0 -78 L30 4Z" fill="${hat}"/>`;
    g += `<g fill="#fff" opacity="0.75"><circle cx="-8" cy="-14" r="5"/><circle cx="10" cy="-30" r="4.5"/><circle cx="-2" cy="-50" r="4"/></g>`;
    g += `<circle cx="0" cy="-80" r="11" fill="#fff"/><path d="M-32 4 Q0 14 32 4" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round"/></g>`;
  }
  g += `</g></g>`;
  return g;
}

/** A standing bunny, about 250 units tall at s = 1, feet at y. */
function bunny({ x, y, s = 1, fur = '#f4efe9', shade = '#ded5ca', outfit = null, flip = false }) {
  let g = `<g transform="translate(${f(x)} ${f(y)}) scale(${flip ? -s : s} ${s})">`;
  g += `<ellipse cx="0" cy="0" rx="46" ry="9" fill="#000" opacity="0.12"/>`;
  g += `<circle cx="40" cy="-52" r="15" fill="#fff"/>`;
  g += `<ellipse cx="-20" cy="-6" rx="20" ry="10" fill="${shade}"/><ellipse cx="20" cy="-6" rx="20" ry="10" fill="${shade}"/>`;
  g += `<path d="M-38 -8 Q-46 -90 0 -96 Q46 -90 38 -8Z" fill="${fur}"/>`;
  if (outfit)
    g += `<path d="M-40 -12 Q-44 -70 -24 -84 L24 -84 Q44 -70 40 -12Z" fill="${outfit}"/><g fill="#fff" opacity="0.55"><circle cx="-14" cy="-40" r="4"/><circle cx="12" cy="-56" r="4"/><circle cx="14" cy="-26" r="4"/></g>`;
  g += `<ellipse cx="-34" cy="-62" rx="10" ry="20" fill="${fur}" transform="rotate(25 -34 -62)"/>`;
  g += `<ellipse cx="34" cy="-62" rx="10" ry="20" fill="${fur}" transform="rotate(-25 34 -62)"/>`;
  g += `<ellipse cx="-16" cy="-200" rx="14" ry="48" fill="${fur}" transform="rotate(-10 -16 -170)"/>`;
  g += `<ellipse cx="18" cy="-196" rx="14" ry="48" fill="${fur}" transform="rotate(14 18 -160)"/>`;
  g += `<ellipse cx="-16" cy="-196" rx="6" ry="34" fill="#ffc2cf" transform="rotate(-10 -16 -170)"/>`;
  g += `<ellipse cx="18" cy="-192" rx="6" ry="34" fill="#ffc2cf" transform="rotate(14 18 -160)"/>`;
  g += `<circle cx="0" cy="-128" r="44" fill="${fur}"/>`;
  g += `<circle cx="-16" cy="-134" r="6.5" fill="#2b1d16"/><circle cx="16" cy="-134" r="6.5" fill="#2b1d16"/>`;
  g += `<circle cx="-14" cy="-137" r="2.3" fill="#fff"/><circle cx="18" cy="-137" r="2.3" fill="#fff"/>`;
  g += `<path d="M-6 -118 L6 -118 L0 -111Z" fill="#ff8fa3"/>`;
  g += `<path d="M0 -111 v6 M-8 -102 Q-4 -98 0 -104 Q4 -98 8 -102" stroke="#2b1d16" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
  g += `<g stroke="#b8aa9a" stroke-width="2" stroke-linecap="round"><path d="M-14 -114 l-26 -4 M-14 -109 l-26 4 M14 -114 l26 -4 M14 -109 l26 4"/></g>`;
  g += `<ellipse cx="-28" cy="-114" rx="8" ry="5" fill="#ff8fa3" opacity="0.5"/><ellipse cx="28" cy="-114" rx="8" ry="5" fill="#ff8fa3" opacity="0.5"/>`;
  g += `</g>`;
  return g;
}

function cloud(cx, cy, k = 1, op = 0.9) {
  return `<g fill="#fff" opacity="${op}" transform="translate(${f(cx)} ${f(cy)}) scale(${k})"><ellipse rx="95" ry="38"/><ellipse cx="60" cy="-24" rx="62" ry="42"/><ellipse cx="-55" cy="-12" rx="52" ry="32"/></g>`;
}

function flower(x, y, c, k = 1) {
  return `<g transform="translate(${f(x)} ${f(y)}) scale(${k})">${[0, 72, 144, 216, 288].map((a) => `<ellipse rx="7" ry="13" cy="-11" fill="${c}" transform="rotate(${a})"/>`).join('')}<circle r="6" fill="#ffb000"/></g>`;
}

function backyardPuppies() {
  const w = 1600,
    h = 1200,
    r = rng(301);
  const defs = `<linearGradient id="by-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc7f5"/><stop offset="1" stop-color="#d6f0ff"/></linearGradient>`;
  let b = `<rect width="${w}" height="${h}" fill="url(#by-sky)"/>`;
  b += `<circle cx="1360" cy="190" r="95" fill="#ffd95e"/><circle cx="1360" cy="190" r="140" fill="#ffd95e" opacity="0.25"/>`;
  b += cloud(260, 150, 1.1) + cloud(760, 110, 0.8) + cloud(1060, 220, 0.9, 0.8);
  // hedge and fence
  b += `<path d="M0 560 Q80 500 160 560 Q240 500 320 560 Q400 505 480 560 Q560 500 640 560 Q720 505 800 560 Q880 500 960 560 Q1040 505 1120 560 Q1200 500 1280 560 Q1360 505 1440 560 Q1520 500 1600 560 V700 H0Z" fill="#4e9c4b"/>`;
  for (let x = -10; x < w; x += 64)
    b += `<path d="M${x} 720 V600 L${x + 22} 575 L${x + 44} 600 V720Z" fill="#fffaf0" stroke="#e2d6c2" stroke-width="3"/>`;
  b += `<rect x="0" y="618" width="${w}" height="16" fill="#f3e9d8"/><rect x="0" y="680" width="${w}" height="16" fill="#f3e9d8"/>`;
  // lawn
  b += `<path d="M0 700 Q400 660 800 700 T1600 690 V1200 H0Z" fill="#8fd16f"/>`;
  b += `<path d="M0 880 Q500 820 1000 880 T1600 860 V1200 H0Z" fill="#76c25b"/>`;
  // tree
  b += `<path d="M150 760 Q170 560 140 420 L210 420 Q190 560 230 760Z" fill="#8a5a36"/>`;
  b += `<g fill="#3f9a47"><circle cx="120" cy="360" r="120"/><circle cx="250" cy="330" r="130"/><circle cx="190" cy="220" r="120"/><circle cx="60" cy="250" r="90"/></g>`;
  b += `<g fill="#56b25a"><circle cx="210" cy="250" r="70"/><circle cx="110" cy="320" r="60"/></g>`;
  for (let i = 0; i < 9; i++)
    b += `<circle cx="${f(60 + r() * 260)}" cy="${f(220 + r() * 190)}" r="13" fill="#ff5d5d"/>`;
  // dog house
  b += `<g transform="translate(1180 480)"><rect x="20" y="110" width="320" height="250" fill="#f2b84b"/><path d="M0 125 L180 0 L360 125 Z" fill="#d9483b"/><path d="M0 125 L180 0 L360 125" fill="none" stroke="#b8372c" stroke-width="14" stroke-linejoin="round"/>`;
  for (let k = 0; k < 6; k++)
    b += `<path d="M20 ${150 + k * 40} H340" stroke="#e0a43c" stroke-width="4"/>`;
  b += `<path d="M115 360 V250 Q180 170 245 250 V360Z" fill="#5a3a26"/><circle cx="180" cy="78" r="30" fill="#fff4d6"/><g fill="#d9483b"><ellipse cx="180" cy="88" rx="11" ry="9"/><circle cx="166" cy="72" r="5"/><circle cx="176" cy="65" r="5"/><circle cx="188" cy="66" r="5"/><circle cx="196" cy="74" r="5"/></g></g>`;
  b += `<g transform="translate(1070 880)"><ellipse rx="62" ry="18" fill="#3c7dd9"/><path d="M-62 0 Q-58 34 0 36 Q58 34 62 0Z" fill="#2f66b8"/><ellipse rx="50" ry="10" fill="#c98a4a"/></g>`;
  // flowers and grass tufts
  for (let i = 0; i < 160; i++) {
    const x = r() * w,
      y = 740 + r() * 460;
    if (Math.hypot(x - 760, y - 900) < 330) continue;
    if (x > 1140 && y < 890) continue;
    if (Math.hypot(x - 1330, y - 990) < 170 || Math.hypot(x - 1070, y - 880) < 90) continue;
    if (r() < 0.55)
      b += `<path d="M${f(x)} ${f(y)} q${f(r() * 10 - 5)} -24 ${f(r() * 14 - 7)} -36" stroke="#4f9e45" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    else
      b += flower(
        x,
        y,
        pick(r, ['#ff7aa2', '#ffd23f', '#ffffff', '#b28dff', '#ff9a3c']),
        0.9 + r() * 0.5,
      );
  }
  // ball and bone
  b += `<g transform="translate(980 1060)"><ellipse cy="48" rx="56" ry="10" fill="#000" opacity="0.12"/><circle r="54" fill="#ff5a5f"/><path d="M-54 0 Q0 -30 54 0" stroke="#ffd23f" stroke-width="14" fill="none"/><path d="M-50 18 Q0 -10 50 18" stroke="#fff" stroke-width="8" fill="none"/></g>`;
  b += `<g transform="translate(330 1060) rotate(-18)"><rect x="-60" y="-12" width="120" height="24" rx="12" fill="#fff8ec"/><g fill="#fff8ec"><circle cx="-62" cy="-14" r="17"/><circle cx="-62" cy="14" r="17"/><circle cx="62" cy="-14" r="17"/><circle cx="62" cy="14" r="17"/></g></g>`;
  // butterflies
  for (const [bx, by, c] of [
    [560, 420, '#ff8fd1'],
    [1010, 360, '#ffb347'],
  ])
    b += `<g transform="translate(${bx} ${by})"><ellipse cx="-14" cy="-6" rx="16" ry="12" fill="${c}"/><ellipse cx="14" cy="-6" rx="16" ry="12" fill="${c}"/><ellipse cx="-10" cy="10" rx="10" ry="8" fill="${c}"/><ellipse cx="10" cy="10" rx="10" ry="8" fill="${c}"/><rect x="-3" y="-14" width="6" height="30" rx="3" fill="#3b2a1e"/></g>`;
  // puppies
  b += puppy({ x: 560, y: 790, s: 1.25, p: PUPS.golden, tilt: -10, collar: '#3c8dde' });
  b += puppy({ x: 830, y: 860, s: 1.35, p: PUPS.spotty, tilt: 8, collar: '#e5484d' });
  b += puppy({
    x: 1330,
    y: 990,
    s: 1.05,
    p: PUPS.cocoa,
    tilt: -6,
    collar: '#ffb020',
    tongue: false,
  });
  return { w, h, svg: svg(w, h, b, defs) };
}

function puppyParty() {
  const w = 1800,
    h = 1200,
    r = rng(302);
  let b = `<rect width="${w}" height="${h}" fill="#fde2ea"/>`;
  for (let x = 0; x < w; x += 90)
    b += `<rect x="${x}" y="0" width="45" height="900" fill="#fbd2df"/>`;
  b += `<rect y="900" width="${w}" height="300" fill="#f0c590"/>`;
  for (let x = -40; x < w; x += 160)
    b += `<path d="M${x} 900 L${x + 60} 1200" stroke="#e2b27a" stroke-width="4"/>`;
  b += `<rect y="890" width="${w}" height="22" fill="#fff3e6"/>`;
  // bunting
  const colors = ['#ff5a5f', '#ffb020', '#4cc38a', '#3c8dde', '#a970ff'];
  b += `<path d="M0 70 Q450 190 900 80 Q1350 190 1800 70" stroke="#8a5a3c" stroke-width="5" fill="none"/>`;
  const quad = (a, c, e, s) => (1 - s) * (1 - s) * a + 2 * (1 - s) * s * c + s * s * e;
  for (let i = 0; i < 18; i++) {
    const half = i < 9 ? 0 : 1,
      s = ((i % 9) + 0.5) / 9;
    const x = quad(half * 900, half * 900 + 450, half * 900 + 900, s);
    const yy = quad(half ? 80 : 70, 190, half ? 70 : 80, s);
    b += `<path d="M${f(x - 38)} ${f(yy - 2)} L${f(x + 38)} ${f(yy - 2)} L${f(x)} ${f(yy + 76)}Z" fill="${colors[i % 5]}"/>`;
  }
  // balloons
  const balloon = (x, y, c) =>
    `<path d="M${x} ${y + 92} q-18 80 10 150 q20 60 -6 140" stroke="#8a7a6a" stroke-width="3" fill="none"/><ellipse cx="${x}" cy="${y}" rx="72" ry="88" fill="${c}"/><path d="M${x - 10} ${y + 86} L${x + 10} ${y + 86} L${x} ${y + 100}Z" fill="${c}"/><ellipse cx="${x - 24}" cy="${y - 34}" rx="14" ry="24" fill="#fff" opacity="0.45" transform="rotate(-20 ${x - 24} ${y - 34})"/>`;
  b += balloon(140, 330, '#ff5a5f') + balloon(270, 250, '#ffb020') + balloon(210, 470, '#3c8dde');
  b +=
    balloon(1560, 250, '#a970ff') + balloon(1680, 360, '#4cc38a') + balloon(1540, 470, '#ff7aa2');
  // puppies behind the table
  b += puppy({
    x: 640,
    y: 600,
    s: 0.95,
    p: PUPS.cocoa,
    tilt: -8,
    hat: '#3c8dde',
    collar: '#ffb020',
  });
  b += puppy({
    x: 1180,
    y: 600,
    s: 0.95,
    p: PUPS.patch,
    tilt: 9,
    hat: '#4cc38a',
    collar: '#a970ff',
  });
  // table
  b += `<rect x="420" y="740" width="960" height="40" rx="10" fill="#fffaf2"/>`;
  let cloth = `M420 760 H1380 V840`;
  for (let x = 1380; x > 420; x -= 60) cloth += ` Q${x - 30} 885 ${x - 60} 840`;
  b += `<path d="${cloth} Z" fill="#fffaf2"/>`;
  b += `<path d="M420 840 ${Array.from({ length: 16 }, (_, k) => `Q${450 + k * 60} 885 ${480 + k * 60} 840`).join(' ')}" stroke="#ff9cb8" stroke-width="6" fill="none"/>`;
  b += `<rect x="560" y="840" width="26" height="60" fill="#e2b27a"/><rect x="1214" y="840" width="26" height="60" fill="#e2b27a"/>`;
  // cake
  b += `<g transform="translate(900 740)"><ellipse cx="0" cy="0" rx="200" ry="18" fill="#e7d8c8"/>`;
  b += `<rect x="-170" y="-120" width="340" height="120" rx="16" fill="#ff9cb8"/><path d="M-170 -100 ${Array.from({ length: 10 }, (_, k) => `Q${-153 + k * 34} -70 ${-136 + k * 34} -100`).join(' ')} V-120 H-170Z" fill="#fff6fa"/>`;
  b += `<rect x="-125" y="-215" width="250" height="100" rx="14" fill="#ffe08a"/><path d="M-125 -195 ${Array.from({ length: 8 }, (_, k) => `Q${-110 + k * 31.25} -168 ${-93.75 + k * 31.25} -195`).join(' ')} V-215 H-125Z" fill="#fff6fa"/>`;
  b += `<rect x="-85" y="-290" width="170" height="80" rx="12" fill="#b7e4ff"/><path d="M-85 -272 ${Array.from({ length: 6 }, (_, k) => `Q${-71 + k * 28.33} -250 ${-56.67 + k * 28.33} -272`).join(' ')} V-290 H-85Z" fill="#fff6fa"/>`;
  for (let i = 0; i < 70; i++) {
    const tier = i % 3,
      hw = [150, 108, 70][tier],
      top = [-95, -190, -265][tier],
      hh = [80, 70, 55][tier];
    const sx = -hw + r() * hw * 2,
      sy = top + r() * (hh - 10);
    b += `<rect x="${f(sx)}" y="${f(sy)}" width="12" height="4" rx="2" fill="${pick(r, colors)}" transform="rotate(${f(r() * 180)} ${f(sx + 6)} ${f(sy + 2)})"/>`;
  }
  for (const cx of [-48, -16, 16, 48]) {
    b += `<rect x="${cx - 6}" y="-350" width="12" height="62" rx="4" fill="${colors[(cx + 48) / 32]}"/><path d="M${cx - 5} -350 l10 -12 M${cx - 5} -334 l10 -12 M${cx - 5} -318 l10 -12" stroke="#fff" stroke-width="3"/>`;
    b += `<path d="M${cx} -390 Q${cx + 13} -368 ${cx} -356 Q${cx - 13} -368 ${cx} -390Z" fill="#ffb020"/><path d="M${cx} -378 Q${cx + 6} -366 ${cx} -360 Q${cx - 6} -366 ${cx} -378Z" fill="#fff3a6"/>`;
  }
  b += `</g>`;
  // presents
  const present = (x, y, wd, ht, c, rb) =>
    `<rect x="${x}" y="${y}" width="${wd}" height="${ht}" rx="6" fill="${c}"/><rect x="${x + wd / 2 - 9}" y="${y}" width="18" height="${ht}" fill="${rb}"/><rect x="${x - 6}" y="${y - 10}" width="${wd + 12}" height="26" rx="6" fill="${c}"/><rect x="${x + wd / 2 - 9}" y="${y - 10}" width="18" height="26" fill="${rb}"/><path d="M${x + wd / 2} ${y - 10} q-40 -40 -50 -6 q4 20 50 6 q40 -40 50 -6 q-4 20 -50 6Z" fill="${rb}"/>`;
  b +=
    present(470, 650, 110, 90, '#3c8dde', '#ffd23f') +
    present(1230, 670, 100, 70, '#a970ff', '#ff7aa2');
  // front puppies
  b += puppy({
    x: 230,
    y: 860,
    s: 1.35,
    p: PUPS.golden,
    tilt: 10,
    hat: '#ff5a5f',
    collar: '#3c8dde',
  });
  b += puppy({
    x: 1560,
    y: 870,
    s: 1.35,
    p: PUPS.spotty,
    tilt: -10,
    hat: '#ffb020',
    collar: '#e5484d',
  });
  // confetti
  for (let i = 0; i < 140; i++) {
    const x = r() * w,
      y = r() * 1150;
    if (x > 360 && x < 1440 && y > 300 && y < 900) continue;
    if (Math.hypot(x - 230, y - 820) < 230 || Math.hypot(x - 1560, y - 830) < 230) continue;
    b += `<rect x="${f(x)}" y="${f(y)}" width="${f(8 + r() * 10)}" height="${f(5 + r() * 5)}" rx="2" fill="${pick(r, colors)}" transform="rotate(${f(r() * 180)} ${f(x)} ${f(y)})"/>`;
  }
  return { w, h, svg: svg(w, h, b) };
}

function bunnyDollhouse() {
  const w = 1200,
    h = 1600,
    r = rng(303);
  let b = `<rect width="${w}" height="${h}" fill="#e9f3ef"/>`;
  for (let y = 20; y < 1450; y += 60)
    for (let x = (y / 60) % 2 ? 30 : 0; x < w; x += 60)
      b += `<circle cx="${x}" cy="${y}" r="5" fill="#d3e7df"/>`;
  b += `<rect y="1450" width="${w}" height="150" fill="#d9a873"/>`;
  for (let x = 0; x < w; x += 150)
    b += `<path d="M${x} 1450 V1600" stroke="#c48f5a" stroke-width="4"/>`;
  // roof and chimney
  b += `<rect x="820" y="210" width="80" height="170" fill="#b9594a"/><rect x="805" y="196" width="110" height="28" rx="6" fill="#9c4538"/>`;
  b += `<path d="M70 540 L600 150 L1130 540Z" fill="#e8677f"/>`;
  for (let row = 0; row < 6; row++) {
    const y = 230 + row * 55,
      half = ((y - 150) / 390) * 530;
    for (let x = 600 - half + 20; x < 600 + half - 20; x += 50)
      b += `<path d="M${f(x - 25)} ${y} Q${f(x)} ${y + 34} ${f(x + 25)} ${y}" fill="none" stroke="#d14f69" stroke-width="5"/>`;
  }
  b += `<path d="M70 540 L600 150 L1130 540" fill="none" stroke="#a83a54" stroke-width="26" stroke-linejoin="round" stroke-linecap="round"/>`;
  // attic window
  b += `<circle cx="600" cy="400" r="78" fill="#fff4dc"/><circle cx="600" cy="400" r="62" fill="#1d2b5c"/>`;
  b += `<path d="M600 362 l9 20 22 2 -17 14 5 22 -19 -12 -19 12 5 -22 -17 -14 22 -2Z" fill="#ffd95e"/><circle cx="572" cy="430" r="4" fill="#fff"/><circle cx="634" cy="372" r="3" fill="#fff"/>`;
  b += `<path d="M538 400 H662 M600 338 V462" stroke="#fff4dc" stroke-width="8"/>`;
  // house body
  const L = 120,
    R = 1080,
    T = 540,
    B = 1450,
    mid = 600,
    floors = [T, 843, 1146, B];
  const rooms = [
    ['#cfe6ff', 'stripes'],
    ['#fff1b8', 'dots'],
    ['#ffd9cc', 'dots'],
    ['#d5f3ee', 'tiles'],
    ['#e3f5d6', 'check'],
    ['#efe0ff', 'stripes'],
  ];
  rooms.forEach(([c, pat], i) => {
    const x0 = i % 2 ? mid : L,
      x1 = i % 2 ? R : mid,
      y0 = floors[Math.floor(i / 2)],
      y1 = floors[Math.floor(i / 2) + 1];
    b += `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="${c}"/>`;
    const tint = 'rgba(255,255,255,0.55)';
    if (pat === 'stripes')
      for (let x = x0 + 10; x < x1; x += 40)
        b += `<rect x="${x}" y="${y0}" width="16" height="${y1 - y0}" fill="${tint}"/>`;
    if (pat === 'dots')
      for (let y = y0 + 25; y < y1 - 60; y += 45)
        for (let x = x0 + 25; x < x1; x += 45)
          b += `<circle cx="${x}" cy="${y}" r="6" fill="${tint}"/>`;
    if (pat === 'tiles') {
      for (let x = x0; x < x1; x += 40)
        b += `<path d="M${x} ${y0} V${y1}" stroke="${tint}" stroke-width="3"/>`;
      for (let y = y0; y < y1; y += 40)
        b += `<path d="M${x0} ${y} H${x1}" stroke="${tint}" stroke-width="3"/>`;
    }
    if (pat === 'check')
      for (let y = y0; y < y1 - 60; y += 40)
        for (let x = x0 + (((y - y0) / 40) % 2) * 40; x < x1; x += 80)
          b += `<rect x="${x}" y="${y}" width="40" height="40" fill="${tint}"/>`;
    b += `<rect x="${x0}" y="${y1 - 26}" width="${x1 - x0}" height="26" fill="#e0b183"/>`;
  });
  // bedroom (top left)
  b += `<rect x="190" y="600" width="130" height="110" rx="8" fill="#fff" stroke="#b5835a" stroke-width="8"/><path d="M190 655 H320 M255 600 V710" stroke="#b5835a" stroke-width="6"/>`;
  b += `<path d="M175 590 Q215 660 180 730 H200 Q240 660 205 590Z M335 590 Q295 660 330 730 H310 Q270 660 305 590Z" fill="#ff9cb8"/>`;
  b += `<rect x="370" y="660" width="26" height="160" rx="6" fill="#a66b43"/><rect x="540" y="700" width="22" height="120" rx="6" fill="#a66b43"/>`;
  b += `<rect x="370" y="740" width="192" height="60" rx="10" fill="#fff"/>`;
  for (let k = 0; k < 6; k++)
    b += `<rect x="${396 + k * 24}" y="745" width="24" height="50" fill="${['#ffb020', '#4cc38a', '#3c8dde', '#ff7aa2', '#a970ff', '#ff5a5f'][k]}" opacity="0.85"/>`;
  b += `<ellipse cx="420" cy="732" rx="34" ry="16" fill="#fff" stroke="#e5d9cc" stroke-width="3"/>`;
  b += bunny({ x: 470, y: 760, s: 0.55, fur: '#f4efe9', outfit: '#a970ff' });
  // playroom (top right)
  const block = (x, y, c) =>
    `<rect x="${x}" y="${y}" width="46" height="46" rx="6" fill="${c}"/><rect x="${x + 10}" y="${y + 10}" width="26" height="26" rx="4" fill="#fff" opacity="0.35"/>`;
  b += block(660, 771, '#ff5a5f') + block(708, 771, '#3c8dde') + block(684, 725, '#ffb020');
  b += `<circle cx="990" cy="780" r="34" fill="#4cc38a"/><path d="M956 780 Q990 760 1024 780" stroke="#fff" stroke-width="8" fill="none"/>`;
  b += `<rect x="770" y="610" width="200" height="40" rx="8" fill="#a66b43"/><circle cx="800" cy="600" r="14" fill="#ff7aa2"/><rect x="840" y="580" width="26" height="30" rx="4" fill="#3c8dde"/><path d="M900 610 l18 -36 18 36Z" fill="#4cc38a"/>`;
  b += bunny({ x: 820, y: 815, s: 0.5, fur: '#d8c3a5', shade: '#c4ad8c', outfit: '#4cc38a' });
  // living room (middle left)
  b += `<rect x="190" y="880" width="120" height="90" rx="6" fill="#fff" stroke="#c48f5a" stroke-width="8"/><path d="M196 960 L240 915 L270 940 L290 920 L304 960Z" fill="#6cc070"/><circle cx="280" cy="902" r="12" fill="#ffd23f"/>`;
  b += `<ellipse cx="360" cy="1110" rx="200" ry="22" fill="#a970ff" opacity="0.5"/>`;
  b += `<rect x="170" y="1000" width="260" height="90" rx="26" fill="#3c8dde"/><rect x="190" y="960" width="220" height="70" rx="22" fill="#5aa2ea"/><rect x="160" y="990" width="40" height="100" rx="18" fill="#2f78c4"/><rect x="400" y="990" width="40" height="100" rx="18" fill="#2f78c4"/>`;
  b += `<path d="M500 900 h60 l-12 50 h-36Z" fill="#ffd23f"/><rect x="525" y="950" width="10" height="150" fill="#8a5a3c"/><ellipse cx="530" cy="1102" rx="34" ry="8" fill="#8a5a3c"/>`;
  b += bunny({ x: 300, y: 1050, s: 0.55, fur: '#9b8a7a', shade: '#85766a', outfit: '#ff9cb8' });
  b += `<g transform="rotate(-6 300 1022)"><rect x="272" y="1004" width="56" height="38" rx="4" fill="#ff5a5f"/><path d="M300 1004 V1042" stroke="#c93c41" stroke-width="3"/><rect x="278" y="1009" width="18" height="4" rx="2" fill="#fff" opacity="0.7"/></g>`;
  // bathroom (middle right)
  b += `<rect x="900" y="890" width="110" height="130" rx="55" fill="#fff" stroke="#9fd7cf" stroke-width="8"/><ellipse cx="955" cy="955" rx="36" ry="48" fill="#cfeff8"/>`;
  b += `<path d="M640 1030 H880 Q880 1110 800 1110 H720 Q640 1110 640 1030Z" fill="#fff"/><rect x="630" y="1020" width="260" height="20" rx="10" fill="#f2f2f2"/>`;
  b += `<g fill="#fff" stroke="#bfe6ef" stroke-width="3">${Array.from({ length: 9 }, (_, k) => `<circle cx="${660 + k * 26}" cy="${1018 - (k % 2) * 10}" r="${16 + (k % 3) * 4}"/>`).join('')}</g>`;
  b += `<g transform="translate(860 1000)"><ellipse rx="22" ry="16" fill="#ffd23f"/><circle cx="-14" cy="-16" r="11" fill="#ffd23f"/><path d="M-25 -16 l-10 4 10 3Z" fill="#ff8a1e"/><circle cx="-16" cy="-19" r="2.5" fill="#2b1d16"/></g>`;
  b += `<path d="M1050 860 q-20 40 0 80 M1040 900 q40 -20 30 -50" stroke="#4cc38a" stroke-width="10" fill="none" stroke-linecap="round"/><rect x="1028" y="930" width="40" height="40" rx="6" fill="#ff9a3c"/>`;
  // kitchen (bottom left)
  b += `<rect x="160" y="1250" width="150" height="174" rx="8" fill="#fff"/><rect x="175" y="1300" width="120" height="100" rx="6" fill="#e6e6e6"/><circle cx="200" cy="1270" r="8" fill="#ff5a5f"/><circle cx="230" cy="1270" r="8" fill="#ff5a5f"/>`;
  b += `<path d="M180 1240 h100 v-40 q-50 -16 -100 0Z" fill="#9aa3ad"/><path d="M215 1190 q10 -30 0 -50 M245 1190 q10 -30 0 -50" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.8"/>`;
  b += `<rect x="380" y="1300" width="200" height="16" rx="6" fill="#a66b43"/><rect x="395" y="1316" width="14" height="108" fill="#a66b43"/><rect x="551" y="1316" width="14" height="108" fill="#a66b43"/>`;
  b += `<path d="M440 1300 v-36 a40 40 0 0 1 80 0 v36Z" fill="#ff9cb8"/><path d="M440 1264 h80" stroke="#fff" stroke-width="8"/><circle cx="480" cy="1220" r="10" fill="#ff5a5f"/>`;
  b += bunny({ x: 360, y: 1424, s: 0.55, fur: '#f4efe9', outfit: '#ff5a5f', flip: true });
  // hall (bottom right): stairs, door and a pet puppy
  b += `<rect x="900" y="1200" width="150" height="224" rx="70" fill="#4cc38a"/><rect x="900" y="1270" width="150" height="154" fill="#4cc38a"/><circle cx="975" cy="1260" r="30" fill="#cfeff8" stroke="#fff" stroke-width="6"/><circle cx="1025" cy="1340" r="8" fill="#ffd23f"/>`;
  for (let k = 0; k < 5; k++)
    b += `<rect x="${620 + k * 50}" y="${1404 - k * 52}" width="${300 - k * 50}" height="20" fill="#b5835a"/>`;
  b += `<path d="M620 1424 L620 1404 M640 1404 L860 1196" stroke="#8a5a3c" stroke-width="8" stroke-linecap="round"/>`;
  b += puppy({ x: 760, y: 1355, s: 0.34, p: PUPS.golden, tilt: -10, collar: '#3c8dde' });
  // frame and floors over rooms
  for (const fy of floors.slice(1, 3))
    b += `<rect x="${L - 12}" y="${fy - 10}" width="${R - L + 24}" height="20" fill="#c48f5a"/>`;
  b += `<rect x="${mid - 10}" y="${T}" width="20" height="${B - T}" fill="#c48f5a"/>`;
  b += `<rect x="${L}" y="${T}" width="${R - L}" height="${B - T}" fill="none" stroke="#b5835a" stroke-width="26"/>`;
  b += `<rect x="80" y="1450" width="1040" height="44" rx="10" fill="#9c6b45"/>`;
  b += `<g>${[0, 1, 2].map((k) => flower(60 + k * 30, 1480 - (k % 2) * 14, ['#ff7aa2', '#ffd23f', '#b28dff'][k], 1.2)).join('')}</g>`;
  b += `<rect x="40" y="1490" width="130" height="80" rx="12" fill="#ff9a3c"/>`;
  void r;
  return { w, h, svg: svg(w, h, b) };
}

function puppyBath() {
  const w = 1400,
    h = 1400,
    r = rng(304);
  let b = `<rect width="${w}" height="${h}" fill="#cdeef0"/>`;
  for (let x = 0; x <= w; x += 70)
    b += `<path d="M${x} 0 V700" stroke="#fff" stroke-width="4" opacity="0.8"/>`;
  for (let y = 0; y <= 700; y += 70)
    b += `<path d="M0 ${y} H${w}" stroke="#fff" stroke-width="4" opacity="0.8"/>`;
  b += `<rect y="700" width="${w}" height="460" fill="#9fdcdf"/><rect y="690" width="${w}" height="20" fill="#fff"/>`;
  b += `<rect y="1160" width="${w}" height="240" fill="#f7d7a8"/>`;
  for (let x = 0; x < w; x += 100)
    for (let y = 1160; y < h; y += 100)
      if (((x + y) / 100) % 2)
        b += `<rect x="${x}" y="${y}" width="100" height="100" fill="#f0c78f"/>`;
  // window
  b += `<rect x="120" y="140" width="260" height="300" rx="130" fill="#fff"/><rect x="140" y="160" width="220" height="260" rx="110" fill="#8fd2ff"/>`;
  b +=
    cloud(230, 290, 0.6) +
    `<path d="M250 160 V420 M140 300 H360" stroke="#fff" stroke-width="12"/>`;
  // shelf with bottles
  b += `<rect x="520" y="430" width="300" height="18" rx="6" fill="#c48f5a"/>`;
  b += `<rect x="545" y="350" width="50" height="80" rx="14" fill="#ff7aa2"/><rect x="558" y="330" width="24" height="24" rx="4" fill="#fff"/>`;
  b += `<rect x="620" y="370" width="60" height="60" rx="16" fill="#a970ff"/><rect x="700" y="340" width="44" height="90" rx="12" fill="#4cc38a"/><rect x="712" y="318" width="20" height="26" rx="4" fill="#fff"/>`;
  b += `<g transform="translate(790 400)"><path d="M-14 30 Q-24 -10 0 -30 Q24 -10 14 30Z" fill="#ffd23f"/></g>`;
  // towel rail
  b += `<rect x="1000" y="220" width="300" height="14" rx="7" fill="#b9bec4"/><path d="M1030 227 H1270 V540 Q1150 560 1030 540Z" fill="#ff9a3c"/>`;
  for (let k = 0; k < 4; k++)
    b += `<rect x="1030" y="${300 + k * 60}" width="240" height="18" fill="#fff" opacity="0.6"/>`;
  // puppy in the tub
  b += puppy({ x: 700, y: 790, s: 1.7, p: PUPS.golden, tilt: -8, collar: '#3c8dde', tail: false });
  // foam hat
  b += `<g fill="#fff" stroke="#d7eef7" stroke-width="3"><circle cx="660" cy="600" r="36"/><circle cx="710" cy="585" r="44"/><circle cx="760" cy="605" r="32"/><circle cx="700" cy="545" r="28"/></g>`;
  // tub
  b += `<path d="M190 860 H1210 Q1200 1110 980 1120 H420 Q200 1110 190 860Z" fill="#ffffff"/>`;
  b += `<path d="M230 930 Q240 1080 420 1092 H980 Q1160 1080 1170 930" fill="none" stroke="#e3f2f6" stroke-width="18"/>`;
  b += `<rect x="160" y="840" width="1080" height="44" rx="22" fill="#f4f8fa"/>`;
  b += `<path d="M330 1110 l-30 70 h60 l10 -70Z M1070 1110 l30 70 h-60 l-10 -70Z" fill="#f2b84b"/>`;
  b += `<rect x="1180" y="700" width="20" height="150" rx="8" fill="#b9bec4"/><path d="M1190 700 q0 -50 -60 -50 h-40" stroke="#b9bec4" stroke-width="20" fill="none" stroke-linecap="round"/>`;
  // paws on the rim
  b += `<ellipse cx="560" cy="848" rx="44" ry="26" fill="${PUPS.golden.light}"/><ellipse cx="840" cy="848" rx="44" ry="26" fill="${PUPS.golden.light}"/>`;
  b += `<path d="M538 838 v14 M560 834 v16 M582 838 v14 M818 838 v14 M840 834 v16 M862 838 v14" stroke="${PUPS.golden.shade}" stroke-width="4" stroke-linecap="round"/>`;
  // foam along the rim
  b += `<g fill="#fff" stroke="#d7eef7" stroke-width="3">`;
  for (let x = 200; x < 1220; x += 34) {
    if (x > 505 && x < 615) continue;
    if (x > 785 && x < 895) continue;
    b += `<circle cx="${f(x + r() * 10)}" cy="${f(838 + r() * 18)}" r="${f(22 + r() * 18)}"/>`;
  }
  b += `</g>`;
  // duck
  b += `<g transform="translate(1040 800)"><ellipse cx="0" cy="10" rx="64" ry="42" fill="#ffd23f"/><path d="M40 -10 q40 -10 34 30 q-20 -6 -40 0Z" fill="#ffd23f"/><circle cx="-34" cy="-34" r="34" fill="#ffd23f"/><path d="M-66 -32 q-30 2 -32 12 q20 10 34 0Z" fill="#ff8a1e"/><circle cx="-40" cy="-42" r="6" fill="#2b1d16"/><circle cx="-38" cy="-44" r="2" fill="#fff"/><path d="M-10 8 q30 18 50 -4" stroke="#f2b417" stroke-width="6" fill="none" stroke-linecap="round"/></g>`;
  // floating bubbles
  for (let i = 0; i < 26; i++) {
    const x = 120 + r() * 1160,
      y = 80 + r() * 640,
      rad = 12 + r() * 34;
    if (x > 980 && y < 560) continue;
    if (Math.hypot(x - 700, y - 640) < 230 || Math.hypot(x - 250, y - 290) < 190) continue;
    b += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rad)}" fill="#ffffff" fill-opacity="0.25" stroke="#ffffff" stroke-width="4"/><ellipse cx="${f(x - rad * 0.35)}" cy="${f(y - rad * 0.4)}" rx="${f(rad * 0.25)}" ry="${f(rad * 0.15)}" fill="#fff" transform="rotate(-35 ${f(x - rad * 0.35)} ${f(y - rad * 0.4)})"/>`;
  }
  // bath mat
  b += `<rect x="420" y="1220" width="560" height="120" rx="40" fill="#ff9cb8"/>`;
  for (let k = 0; k < 9; k++)
    b += `<circle cx="${460 + k * 60}" cy="1280" r="12" fill="#fff" opacity="0.6"/>`;
  return { w, h, svg: svg(w, h, b) };
}

const starters = [
  ['animals', 'fox-in-the-meadow', fox],
  ['animals', 'night-owl', owl],
  ['animals', 'happy-whale', whale],
  ['landscapes', 'sunset-mountains', mountains],
  ['landscapes', 'balloon-festival', balloons],
  ['landscapes', 'seaside-village', village],
  ['patterns', 'rainbow-tiles', tiles],
  ['patterns', 'color-bubbles', bubbles],
  ['puppies-and-dollhouses', 'puppies-in-the-backyard', backyardPuppies],
  ['puppies-and-dollhouses', 'puppy-birthday-party', puppyParty],
  ['puppies-and-dollhouses', 'bunny-dollhouse', bunnyDollhouse],
  ['puppies-and-dollhouses', 'puppy-bath-time', puppyBath],
];

for (const [cat, name, fn] of starters) {
  const { svg: s } = fn();
  const dir = join(out, cat);
  await mkdir(dir, { recursive: true });
  const file = join(dir, `${name}.jpg`);
  await sharp(Buffer.from(s)).jpeg({ quality: 88, mozjpeg: true }).toFile(file);
  console.log('wrote', file);
}

await writeFile(
  join(out, 'meta.json'),
  JSON.stringify(
    {
      categories: {
        animals: { order: 1 },
        landscapes: { order: 2 },
        patterns: { order: 3 },
        'puppies-and-dollhouses': { order: 0, title: 'Puppies & Dollhouses' },
      },
      images: {
        'animals/fox-in-the-meadow.jpg': { order: 1, credit: 'Original illustration' },
        'animals/night-owl.jpg': { order: 2, credit: 'Original illustration' },
        'animals/happy-whale.jpg': { order: 3, credit: 'Original illustration' },
        'landscapes/sunset-mountains.jpg': { order: 1, credit: 'Original illustration' },
        'landscapes/balloon-festival.jpg': { order: 2, credit: 'Original illustration' },
        'landscapes/seaside-village.jpg': { order: 3, credit: 'Original illustration' },
        'patterns/rainbow-tiles.jpg': { order: 1, credit: 'Original pattern' },
        'patterns/color-bubbles.jpg': { order: 2, credit: 'Original pattern' },
        'puppies-and-dollhouses/puppies-in-the-backyard.jpg': {
          order: 1,
          credit: 'Original illustration',
        },
        'puppies-and-dollhouses/puppy-birthday-party.jpg': {
          order: 2,
          credit: 'Original illustration',
        },
        'puppies-and-dollhouses/bunny-dollhouse.jpg': { order: 3, credit: 'Original illustration' },
        'puppies-and-dollhouses/puppy-bath-time.jpg': { order: 4, credit: 'Original illustration' },
      },
    },
    null,
    2,
  ) + '\n',
);
console.log('wrote meta.json');
