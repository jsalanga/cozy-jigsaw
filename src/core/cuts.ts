import { deriveSeed, mulberry32, range } from './prng';
import { flattenCubics, polygonBounds, type Rect } from './geom';

/**
 * Classic interlocking cut on a rows x cols grid. Every interior edge is a smooth curve with a
 * tab on one side and a matching blank on the other. All variation comes from a seeded PRNG,
 * so a save only needs the seed to regenerate identical pieces.
 *
 * Puzzle space: x to the right, y down, origin at the picture's top-left corner. The picture
 * is `width` x `height` units; each grid cell is `width / cols` x `height / rows`.
 */

/** Shape parameters for one interior edge, in units of the edge length. */
export interface EdgeParams {
  /** +1 or -1: which side the tab bulges to. */
  flip: 1 | -1;
  /** Tab size (also controls neck width). */
  t: number;
  /** Along-edge shift of the tab centre. */
  b: number;
  /** Perpendicular offset of the tab. */
  c: number;
  /** Neck asymmetry. */
  d: number;
  /** Wobble near the two corners. */
  a: number;
  e: number;
}

/** -1 = blank (indent), 0 = flat border, 1 = tab (bulges out). Order: top, right, bottom, left. */
export type EdgeKinds = [number, number, number, number];

export interface PieceShape {
  id: number;
  row: number;
  col: number;
  /** Cell centre in puzzle space. */
  cx: number;
  cy: number;
  /** Closed outline as cubic segments, absolute puzzle space: [x0,y0, c1x,c1y, c2x,c2y, x1,y1, ...]. */
  path: Float64Array;
  /** Flattened outline relative to the cell centre (for picking). */
  poly: Float64Array;
  /** Bounds of `poly` (relative to the cell centre). */
  bounds: Rect;
  edges: EdgeKinds;
}

export interface CutSpec {
  rows: number;
  cols: number;
  seed: number;
  width: number;
  height: number;
}

export interface Cut extends CutSpec {
  cellW: number;
  cellH: number;
  /** horizontal[r][c]: edge between row r-1 and r (r = 1..rows-1). */
  horizontal: EdgeParams[][];
  /** vertical[r][c]: edge between col c-1 and c (c = 1..cols-1). */
  vertical: EdgeParams[][];
  pieces: PieceShape[];
}

const JITTER = 0.035;

function randomEdge(rng: () => number): EdgeParams {
  return {
    flip: rng() < 0.5 ? 1 : -1,
    t: range(rng, 0.085, 0.108),
    b: range(rng, -JITTER, JITTER),
    c: range(rng, -JITTER * 0.6, JITTER * 0.6),
    d: range(rng, -JITTER, JITTER),
    a: range(rng, -JITTER * 0.7, JITTER * 0.7),
    e: range(rng, -JITTER * 0.7, JITTER * 0.7),
  };
}

/** Normalised control points (u along, v across) for one edge: 10 points = 3 cubics. */
function edgeTemplate(p: EdgeParams): number[] {
  const { t, b, c, d, a, e } = p;
  const f = p.flip;
  const pts: [number, number][] = [
    [0, 0],
    [0.2, a],
    [0.5 + b + d, -t + c],
    [0.5 - t + b, t + c],
    [0.5 - 2 * t + b - d, 3 * t + c],
    [0.5 + 2 * t + b - d, 3 * t + c],
    [0.5 + t + b, t + c],
    [0.5 + b + d, -t + c],
    [0.8, e],
    [1, 0],
  ];
  const out: number[] = [];
  for (const [u, v] of pts) out.push(u, v * f);
  return out;
}

/**
 * Map a normalised edge onto the segment P -> Q. The "+v" side is N = (-D.y, D.x), which for a
 * left-to-right horizontal edge points down (+y) and for a top-to-bottom vertical edge points
 * left (-x).
 */
function placeEdge(norm: number[], px: number, py: number, qx: number, qy: number): number[] {
  const dx = qx - px,
    dy = qy - py;
  const nx = -dy,
    ny = dx;
  const out = new Array<number>(norm.length);
  for (let i = 0; i < norm.length; i += 2) {
    const u = norm[i]!,
      v = norm[i + 1]!;
    out[i] = px + u * dx + v * nx;
    out[i + 1] = py + u * dy + v * ny;
  }
  return out;
}

function straight(px: number, py: number, qx: number, qy: number): number[] {
  return [
    px,
    py,
    px + (qx - px) / 3,
    py + (qy - py) / 3,
    px + ((qx - px) * 2) / 3,
    py + ((qy - py) * 2) / 3,
    qx,
    qy,
  ];
}

/** Reverse a cubic chain given as flat [x,y,...] points. */
function reversePoints(pts: number[]): number[] {
  const out: number[] = [];
  for (let i = pts.length - 2; i >= 0; i -= 2) out.push(pts[i]!, pts[i + 1]!);
  return out;
}

/** Steps per cubic when flattening outlines for picking. */
export const PICK_STEPS = 6;

export function generateCut(spec: CutSpec): Cut {
  const { rows, cols, seed, width, height } = spec;
  const cellW = width / cols;
  const cellH = height / rows;
  const rng = mulberry32(deriveSeed(seed, 1));
  const horizontal: EdgeParams[][] = [];
  const vertical: EdgeParams[][] = [];
  for (let r = 0; r < rows; r++) {
    horizontal.push([]);
    vertical.push([]);
    for (let c = 0; c < cols; c++) {
      horizontal[r]!.push(randomEdge(rng));
      vertical[r]!.push(randomEdge(rng));
    }
  }
  // Pre-place every interior edge once so both neighbours share identical geometry.
  const hPts: number[][][] = [];
  const vPts: number[][][] = [];
  for (let r = 0; r < rows; r++) {
    hPts.push([]);
    vPts.push([]);
    for (let c = 0; c < cols; c++) {
      const x0 = c * cellW,
        y0 = r * cellH;
      hPts[r]!.push(
        r > 0 ? placeEdge(edgeTemplate(horizontal[r]![c]!), x0, y0, x0 + cellW, y0) : [],
      );
      vPts[r]!.push(c > 0 ? placeEdge(edgeTemplate(vertical[r]![c]!), x0, y0, x0, y0 + cellH) : []);
    }
  }

  const pieces: PieceShape[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x0 = c * cellW,
        y0 = r * cellH,
        x1 = x0 + cellW,
        y1 = y0 + cellH;
      const top = r > 0 ? hPts[r]![c]! : straight(x0, y0, x1, y0);
      const right = c < cols - 1 ? vPts[r]![c + 1]! : straight(x1, y0, x1, y1);
      const bottom = r < rows - 1 ? reversePoints(hPts[r + 1]![c]!) : straight(x1, y1, x0, y1);
      const left = c > 0 ? reversePoints(vPts[r]![c]!) : straight(x0, y1, x0, y0);
      const all = [...top, ...right.slice(2), ...bottom.slice(2), ...left.slice(2)];
      const path = Float64Array.from(all);
      const cx = x0 + cellW / 2,
        cy = y0 + cellH / 2;
      const flat = flattenCubics(path, PICK_STEPS);
      for (let i = 0; i < flat.length; i += 2) {
        flat[i] = flat[i]! - cx;
        flat[i + 1] = flat[i + 1]! - cy;
      }
      // Tab direction per side. Horizontal edge with flip f bulges toward +y (into the lower
      // piece): the upper piece has a tab, the lower piece a blank. Vertical edge with flip f
      // bulges toward -x (into the left piece): the right piece has a tab, the left a blank.
      const edges: EdgeKinds = [
        r > 0 ? -horizontal[r]![c]!.flip : 0,
        c < cols - 1 ? -vertical[r]![c + 1]!.flip : 0,
        r < rows - 1 ? horizontal[r + 1]![c]!.flip : 0,
        c > 0 ? vertical[r]![c]!.flip : 0,
      ];
      pieces.push({
        id: r * cols + c,
        row: r,
        col: c,
        cx,
        cy,
        path,
        poly: flat,
        bounds: polygonBounds(flat),
        edges,
      });
    }
  }
  return { ...spec, cellW, cellH, horizontal, vertical, pieces };
}

export const isEdgePiece = (p: { row: number; col: number }, rows: number, cols: number): boolean =>
  p.row === 0 || p.col === 0 || p.row === rows - 1 || p.col === cols - 1;

/** World size of a puzzle: each column is one unit wide, height follows the image aspect. */
export const puzzleSize = (cols: number, aspect: number): { width: number; height: number } => ({
  width: cols,
  height: cols / (aspect > 0 && Number.isFinite(aspect) ? aspect : 1),
});
