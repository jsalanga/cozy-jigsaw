import { describe, expect, it } from 'vitest';
import { generateCut, puzzleSize } from '../src/core/cuts';
import { chooseGrid, DIFFICULTIES, snapFraction } from '../src/core/difficulty';
import { flattenCubics, pointInPolygon, polygonArea } from '../src/core/geom';

const spec = (rows: number, cols: number, seed: number, aspect = cols / rows) => ({
  rows,
  cols,
  seed,
  ...puzzleSize(cols, aspect),
});

describe('chooseGrid', () => {
  it('hits targets with near-square pieces for common aspects', () => {
    for (const aspect of [1, 4 / 3, 3 / 4, 16 / 9, 3 / 2, 2 / 3]) {
      for (const { target } of DIFFICULTIES) {
        const { rows, cols } = chooseGrid(aspect, target);
        const n = rows * cols;
        expect(n / target).toBeGreaterThan(0.7);
        expect(n / target).toBeLessThan(1.45);
        const pieceAspect = (aspect * rows) / cols;
        expect(pieceAspect).toBeGreaterThan(0.62);
        expect(pieceAspect).toBeLessThan(1.6);
      }
    }
  });
  it('gives exact grids when they exist', () => {
    expect(chooseGrid(4 / 3, 12)).toEqual({ rows: 3, cols: 4 });
    expect(chooseGrid(4 / 3, 300)).toEqual({ rows: 15, cols: 20 });
    expect(chooseGrid(1, 100)).toEqual({ rows: 10, cols: 10 });
  });
  it('survives bad aspect input', () => {
    const g = chooseGrid(NaN, 24);
    expect(g.rows * g.cols).toBeGreaterThan(10);
  });
  it('snap tolerance shrinks with piece count', () => {
    expect(snapFraction(6)).toBeGreaterThan(snapFraction(48));
    expect(snapFraction(48)).toBeGreaterThan(snapFraction(300));
  });
});

describe('generateCut', () => {
  it('is deterministic per seed', () => {
    const a = generateCut(spec(4, 5, 1234));
    const b = generateCut(spec(4, 5, 1234));
    expect(a.pieces.map((p) => Array.from(p.path))).toEqual(
      b.pieces.map((p) => Array.from(p.path)),
    );
    const c = generateCut(spec(4, 5, 1235));
    expect(c.pieces.map((p) => Array.from(p.path))).not.toEqual(
      a.pieces.map((p) => Array.from(p.path)),
    );
  });

  it('pairs every interior edge as tab + blank, and borders are flat', () => {
    const cut = generateCut(spec(6, 7, 99));
    const at = (r: number, c: number) => cut.pieces[r * cut.cols + c]!;
    for (const p of cut.pieces) {
      const [t, r, b, l] = p.edges;
      expect(t === 0).toBe(p.row === 0);
      expect(b === 0).toBe(p.row === cut.rows - 1);
      expect(l === 0).toBe(p.col === 0);
      expect(r === 0).toBe(p.col === cut.cols - 1);
      if (p.row > 0) expect(t).toBe(-at(p.row - 1, p.col).edges[2]);
      if (p.col > 0) expect(l).toBe(-at(p.row, p.col - 1).edges[1]);
    }
  });

  it('shares identical geometry between neighbours (reversed)', () => {
    const cut = generateCut(spec(3, 3, 7));
    const a = cut.pieces[0]!; // top-left
    const b = cut.pieces[1]!; // right of it
    // a has a straight top edge (4 points), so its right edge is points 3..12; b.s left edge is last.
    const aRight = Array.from(a.path.slice(6, 26));
    const bLeft = Array.from(b.path.slice(b.path.length - 20));
    const rev: number[] = [];
    for (let i = bLeft.length - 2; i >= 0; i -= 2) rev.push(bLeft[i]!, bLeft[i + 1]!);
    rev.forEach((v, i) => expect(v).toBeCloseTo(aRight[i]!, 9));
  });

  it('tabs bulge outward and blanks inward, geometrically', () => {
    const cut = generateCut(spec(5, 5, 42));
    for (const p of cut.pieces) {
      const poly = flattenCubics(p.path, 12);
      const hw = cut.cellW / 2,
        hh = cut.cellH / 2;
      // A point just past the middle of each side, outward: inside the outline only for tabs.
      const probes: [number, number][] = [
        [p.cx, p.cy - hh - 0.15],
        [p.cx + hw + 0.15, p.cy],
        [p.cx, p.cy + hh + 0.15],
        [p.cx - hw - 0.15, p.cy],
      ];
      const inward: [number, number][] = [
        [p.cx, p.cy - hh + 0.15],
        [p.cx + hw - 0.15, p.cy],
        [p.cx, p.cy + hh - 0.15],
        [p.cx - hw + 0.15, p.cy],
      ];
      p.edges.forEach((kind, side) => {
        // Tab position jitters a little, so test the strongest signal: near the tab's peak.
        if (kind === 1) expect(pointInPolygon(poly, ...probes[side]!)).toBe(true);
        if (kind === -1) expect(pointInPolygon(poly, ...inward[side]!)).toBe(false);
        if (kind === 0) expect(pointInPolygon(poly, ...inward[side]!)).toBe(true);
      });
    }
  });

  it('pieces tile the picture: areas sum to the whole and outlines are clockwise', () => {
    const cut = generateCut(spec(4, 6, 5, 6 / 4));
    let total = 0;
    for (const p of cut.pieces) {
      const a = polygonArea(flattenCubics(p.path, 24));
      expect(a).toBeGreaterThan(0);
      total += a;
    }
    expect(total).toBeCloseTo(cut.width * cut.height, 2);
  });
});
