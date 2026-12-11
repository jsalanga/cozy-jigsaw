import * as THREE from 'three';
import { mulberry32 } from '../core/prng';

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

/** Warm wooden table top, tileable, generated procedurally. */
export function woodTexture(maxAniso: number): THREE.Texture {
  const W = 512,
    H = 512;
  const [c, g] = canvas(W, H);
  const rng = mulberry32(2024);
  const planks = 4;
  const ph = H / planks;
  const img = g.createImageData(W, H);
  const d = img.data;
  const plankTone = Array.from({ length: planks }, () => 0.9 + rng() * 0.18);
  const plankPhase = Array.from({ length: planks }, () => rng() * 100);
  // Periodic value noise so the texture tiles.
  const grid = 16;
  const noise = Array.from({ length: grid * grid }, () => rng());
  const nAt = (x: number, y: number) => {
    const gx = (x / W) * grid,
      gy = (y / H) * grid;
    const x0 = Math.floor(gx),
      y0 = Math.floor(gy);
    const fx = gx - x0,
      fy = gy - y0;
    const s = (i: number, j: number) =>
      noise[(((j % grid) + grid) % grid) * grid + (((i % grid) + grid) % grid)]!;
    const sx = fx * fx * (3 - 2 * fx),
      sy = fy * fy * (3 - 2 * fy);
    const a = s(x0, y0) + (s(x0 + 1, y0) - s(x0, y0)) * sx;
    const b = s(x0, y0 + 1) + (s(x0 + 1, y0 + 1) - s(x0, y0 + 1)) * sx;
    return a + (b - a) * sy;
  };
  for (let y = 0; y < H; y++) {
    const p = Math.floor(y / ph);
    const tone = plankTone[p]!;
    const py = (y % ph) / ph;
    for (let x = 0; x < W; x++) {
      const n = nAt(x, y * 4);
      const grain =
        0.5 +
        0.5 *
          Math.sin(
            (py * 9 + n * 2.2 + plankPhase[p]!) * Math.PI * 2 +
              Math.sin((x / W) * Math.PI * 2 * 2) * 0.8,
          );
      const fine = nAt(x * 8, y * 0.5);
      const v = tone * (0.86 + grain * 0.1 + fine * 0.06);
      const seam = py < 0.012 || py > 0.988 ? 0.72 : 1;
      const i = (y * W + x) * 4;
      d[i] = Math.min(255, 196 * v * seam);
      d[i + 1] = Math.min(255, 140 * v * seam);
      d[i + 2] = Math.min(255, 92 * v * seam);
      d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, maxAniso);
  return t;
}

/** Soft felt mat that marks where the finished puzzle goes. */
export function boardTexture(aspect: number): THREE.Texture {
  const W = aspect >= 1 ? 512 : Math.round(512 * aspect);
  const H = aspect >= 1 ? Math.round(512 / aspect) : 512;
  const [c, g] = canvas(W, H);
  g.fillStyle = '#efe3cf';
  g.fillRect(0, 0, W, H);
  const rng = mulberry32(7);
  for (let i = 0; i < W * H * 0.05; i++) {
    g.fillStyle = rng() < 0.5 ? 'rgba(120,90,60,0.05)' : 'rgba(255,255,255,0.08)';
    g.fillRect(rng() * W, rng() * H, 1.5, 1.5);
  }
  const lw = Math.max(3, Math.round(Math.min(W, H) * 0.012));
  g.strokeStyle = 'rgba(120, 84, 52, 0.55)';
  g.lineWidth = lw;
  g.setLineDash([lw * 3, lw * 2]);
  g.strokeRect(lw / 2, lw / 2, W - lw, H - lw);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Radial soft shadow used under lifted pieces. */
export function blobTexture(): THREE.Texture {
  const S = 128;
  const [c, g] = canvas(S, S);
  const grad = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.55)');
  grad.addColorStop(0.45, 'rgba(0,0,0,0.38)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  return new THREE.CanvasTexture(c);
}
