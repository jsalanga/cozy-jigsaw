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

const starters = [
  ['animals', 'fox-in-the-meadow', fox],
  ['animals', 'night-owl', owl],
  ['animals', 'happy-whale', whale],
  ['landscapes', 'sunset-mountains', mountains],
  ['landscapes', 'balloon-festival', balloons],
  ['landscapes', 'seaside-village', village],
  ['patterns', 'rainbow-tiles', tiles],
  ['patterns', 'color-bubbles', bubbles],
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
      },
    },
    null,
    2,
  ) + '\n',
);
console.log('wrote meta.json');
