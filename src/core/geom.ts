/** 2D helpers shared by cut generation, picking and layout. Puzzle space: x right, y down. */

export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** Quarter turns, clockwise on screen (x right, y down). */
export type Rot = 0 | 1 | 2 | 3;

export const normRot = (r: number): Rot => (((Math.round(r) % 4) + 4) % 4) as Rot;

/** Rotate (x, y) by `rot` quarter turns clockwise on screen. */
export function rotate(x: number, y: number, rot: Rot): Vec2 {
  switch (rot) {
    case 0:
      return { x, y };
    case 1:
      return { x: -y, y: x };
    case 2:
      return { x: -x, y: -y };
    case 3:
      return { x: y, y: -x };
  }
}

/** Inverse of `rotate`. */
export const unrotate = (x: number, y: number, rot: Rot): Vec2 => rotate(x, y, normRot(4 - rot));

export function cubicPoint(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
  t: number,
): Vec2 {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return { x: a * x0 + b * x1 + c * x2 + d * x3, y: a * y0 + b * y1 + c * y2 + d * y3 };
}

/**
 * Flatten a closed path made of cubic segments: pts = [p0, c1, c2, p1, c1, c2, p2, ...] as a flat
 * [x, y, x, y, ...] array. Returns polygon vertices as a flat array (closing point omitted).
 */
export function flattenCubics(pts: ArrayLike<number>, steps: number): Float64Array {
  const segs = (pts.length / 2 - 1) / 3;
  const out = new Float64Array(segs * steps * 2);
  let k = 0;
  for (let s = 0; s < segs; s++) {
    const i = s * 6;
    for (let j = 0; j < steps; j++) {
      const p = cubicPoint(
        pts[i]!,
        pts[i + 1]!,
        pts[i + 2]!,
        pts[i + 3]!,
        pts[i + 4]!,
        pts[i + 5]!,
        pts[i + 6]!,
        pts[i + 7]!,
        j / steps,
      );
      out[k++] = p.x;
      out[k++] = p.y;
    }
  }
  return out;
}

/** Even-odd point-in-polygon test on a flat [x, y, ...] array. */
export function pointInPolygon(poly: ArrayLike<number>, x: number, y: number): boolean {
  let inside = false;
  const n = poly.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = poly[i * 2]!,
      yi = poly[i * 2 + 1]!;
    const xj = poly[j * 2]!,
      yj = poly[j * 2 + 1]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function polygonBounds(poly: ArrayLike<number>): Rect {
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (let i = 0; i < poly.length; i += 2) {
    const x = poly[i]!,
      y = poly[i + 1]!;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY };
}

/** Signed area (positive = clockwise on a y-down screen). */
export function polygonArea(poly: ArrayLike<number>): number {
  let a = 0;
  const n = poly.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    a += poly[j * 2]! * poly[i * 2 + 1]! - poly[i * 2]! * poly[j * 2 + 1]!;
  }
  return a / 2;
}

export const rectsOverlap = (a: Rect, b: Rect): boolean =>
  a.minX < b.maxX && a.maxX > b.minX && a.minY < b.maxY && a.maxY > b.minY;

export function rotateRect(r: Rect, rot: Rot): Rect {
  const a = rotate(r.minX, r.minY, rot);
  const b = rotate(r.maxX, r.maxY, rot);
  return {
    minX: Math.min(a.x, b.x),
    minY: Math.min(a.y, b.y),
    maxX: Math.max(a.x, b.x),
    maxY: Math.max(a.y, b.y),
  };
}
