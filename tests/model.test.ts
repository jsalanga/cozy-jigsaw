import { describe, expect, it } from 'vitest';
import { puzzleSize } from '../src/core/cuts';
import { rotate } from '../src/core/geom';
import { PuzzleModel } from '../src/core/model';
import { mulberry32 } from '../src/core/prng';
import { scatterPieces, tidy } from '../src/core/scatter';

function make(rows = 3, cols = 4, seed = 1) {
  return new PuzzleModel({ rows, cols, seed, ...puzzleSize(cols, cols / rows) });
}

/** Put each piece in its own group at an offset from its solved spot. */
function explode(m: PuzzleModel, spread = 10, rots?: number[]) {
  m.setGroups(
    m.pieces.map((p, i) => ({
      pieces: [p.id],
      x: m.board.x + (i % 5) * spread + 30,
      y: m.board.y + Math.floor(i / 5) * spread + 30,
      rot: (rots?.[i] ?? 0) as 0,
      placed: false,
    })),
  );
}

/** Move group so that piece `pid` has the transform implied by being joined to piece `ref`. */
function alignTo(m: PuzzleModel, pid: number, ref: number, dx = 0, dy = 0) {
  const target = m.groupOf(ref);
  const g = m.groupOf(pid);
  expect(g.rot).toBe(target.rot);
  m.moveGroup(g.id, target.x + dx, target.y + dy);
}

describe('PuzzleModel snapping', () => {
  it('snaps neighbours within tolerance and merges them', () => {
    const m = make();
    explode(m);
    alignTo(m, 1, 0, m.tolerance * 0.6, -m.tolerance * 0.3);
    const res = m.drop(m.groupOf(1).id);
    expect(res.merged.length).toBe(1);
    expect(m.groupOf(0)).toBe(m.groupOf(1));
    expect(m.groupCount).toBe(m.pieceCount - 1);
    // The dropped group moved onto the resting one exactly.
    const c0 = m.pieceCenter(0),
      c1 = m.pieceCenter(1);
    expect(c1.x - c0.x).toBeCloseTo(m.cut.cellW, 9);
    expect(c1.y - c0.y).toBeCloseTo(0, 9);
  });

  it('previews where a drop would land without changing anything', () => {
    const m = make();
    explode(m);
    const before = JSON.stringify(m.getGroups());
    // Free spot: stays where it is.
    const free = m.groupOf(1);
    expect(m.previewDrop(free.id)).toEqual({ x: free.x, y: free.y, rot: 0, snap: null });
    // Near a neighbour: jumps to the neighbour's transform.
    alignTo(m, 1, 0, m.tolerance * 0.5, 0);
    const near = m.previewDrop(m.groupOf(1).id);
    expect(near.snap).toBe('piece');
    expect(near.x).toBeCloseTo(m.groupOf(0).x, 9);
    // Near its spot on the board: lands on the board.
    m.moveGroup(m.groupOf(2).id, m.board.x + m.tolerance * 0.4, m.board.y);
    expect(m.previewDrop(m.groupOf(2).id)).toMatchObject({
      x: m.board.x,
      y: m.board.y,
      snap: 'board',
    });
    // Nothing moved or merged.
    m.moveGroup(m.groupOf(1).id, JSON.parse(before)[1].x, JSON.parse(before)[1].y);
    m.moveGroup(m.groupOf(2).id, JSON.parse(before)[2].x, JSON.parse(before)[2].y);
    expect(JSON.stringify(m.getGroups())).toBe(before);
  });

  it('does not snap outside tolerance or to non-neighbours', () => {
    const m = make();
    explode(m);
    alignTo(m, 1, 0, m.tolerance * 1.5, 0);
    expect(m.drop(m.groupOf(1).id).merged).toEqual([]);
    // Piece 5 (row 1, col 1) is diagonal to piece 0: not a neighbour.
    alignTo(m, 5, 0);
    expect(m.drop(m.groupOf(5).id).merged).toEqual([]);
  });

  it('requires matching rotation, and snaps when both are rotated the same', () => {
    const m = make();
    explode(m, 10, [1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
    // rotation mismatch
    m.moveGroup(m.groupOf(1).id, m.groupOf(0).x, m.groupOf(0).y);
    expect(m.drop(m.groupOf(1).id).merged).toEqual([]);
    // rotate piece 1 to match, about its centre, then align
    const c = m.pieceCenter(1);
    m.rotateGroup(m.groupOf(1).id, c.x, c.y);
    expect(m.groupOf(1).rot).toBe(1);
    alignTo(m, 1, 0, 0.05, 0.05);
    expect(m.drop(m.groupOf(1).id).merged.length).toBe(1);
    // Joined in rotated space: piece 1 is "below" piece 0 on screen (rot 1 = 90deg clockwise).
    const c0 = m.pieceCenter(0),
      c1 = m.pieceCenter(1);
    const d = rotate(m.cut.cellW, 0, 1);
    expect(c1.x - c0.x).toBeCloseTo(d.x, 9);
    expect(c1.y - c0.y).toBeCloseTo(d.y, 9);
  });

  it('rotating a group keeps the pivot fixed and rotates all members together', () => {
    const m = make();
    explode(m);
    alignTo(m, 1, 0);
    m.drop(m.groupOf(1).id);
    const g = m.groupOf(0);
    const pivot = m.groupCenter(g.id);
    const before0 = m.pieceCenter(0);
    for (let i = 0; i < 4; i++) m.rotateGroup(g.id, pivot.x, pivot.y);
    const after0 = m.pieceCenter(0);
    expect(after0.x).toBeCloseTo(before0.x, 9);
    expect(after0.y).toBeCloseTo(before0.y, 9);
    m.rotateGroup(g.id, pivot.x, pivot.y);
    const p0 = m.pieceCenter(0),
      p1 = m.pieceCenter(1);
    expect(p1.x - p0.x).toBeCloseTo(0, 9);
    expect(p1.y - p0.y).toBeCloseTo(m.cut.cellW, 9);
    const c = m.groupCenter(g.id);
    expect(c.x).toBeCloseTo(pivot.x, 9);
    expect(c.y).toBeCloseTo(pivot.y, 9);
  });

  it('groups snap to groups, and onto the board', () => {
    const m = make(2, 2);
    explode(m);
    alignTo(m, 1, 0);
    m.drop(m.groupOf(1).id);
    alignTo(m, 3, 2);
    m.drop(m.groupOf(3).id);
    expect(m.groupCount).toBe(2);
    alignTo(m, 2, 0, 0.1, 0);
    const r = m.drop(m.groupOf(2).id);
    expect(r.completed).toBe(true);
    expect(m.progress()).toBe(1);
  });

  it('places on the board only at rotation 0 and locks placed groups', () => {
    const m = make();
    explode(m);
    const g = m.groupOf(0);
    m.moveGroup(g.id, m.board.x + 0.05, m.board.y - 0.05);
    const r = m.drop(g.id);
    expect(r.placed).toBe(true);
    expect(m.groupOf(0).placed).toBe(true);
    m.moveGroup(m.groupOf(0).id, 100, 100);
    expect(m.groupOf(0).x).toBe(m.board.x); // locked
    expect(m.pick(m.pieceCenter(0).x, m.pieceCenter(0).y)).toBe(-1);
    expect(m.pick(m.pieceCenter(0).x, m.pieceCenter(0).y, true)).toBe(0);

    // A non-adjacent piece placed on the board joins the board group.
    const g5 = m.groupOf(11);
    m.moveGroup(g5.id, m.board.x, m.board.y);
    expect(m.drop(g5.id).placed).toBe(true);
    expect(m.groupOf(11)).toBe(m.groupOf(0));

    // Rotated groups don't place.
    const m2 = make();
    explode(m2, 10, [2]);
    const r2 = m2.groupOf(0);
    m2.moveGroup(r2.id, m2.board.x, m2.board.y);
    expect(m2.drop(r2.id).placed).toBe(false);
  });

  it('picks the top-most piece using the outline', () => {
    const m = make();
    explode(m, 0.4); // heavy overlap
    const top = m.zOrder()[m.zOrder().length - 1]!;
    const pid = m.group(top)!.pieces[0]!;
    const c = m.pieceCenter(pid);
    expect(m.pick(c.x, c.y)).toBe(pid);
    m.bringToFront(m.groupOf(0).id);
    const c0 = m.pieceCenter(0);
    expect(m.pick(c0.x, c0.y)).toBe(0);
    expect(m.pick(1e6, 1e6)).toBe(-1);
  });

  it('picks correctly on rotated pieces (inside a tab, outside a blank)', () => {
    const m = make(3, 3, 77);
    explode(m, 10, [1, 1, 1, 1, 1, 1, 1, 1, 1]);
    const center = m.pieces[4]!; // all four sides are interior
    const g = m.groupOf(4);
    const half = m.cut.cellW / 2;
    const sides: [number, number][] = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ];
    center.edges.forEach((kind, s) => {
      const [dx, dy] = sides[s]!;
      const dist = kind === 1 ? half + 0.15 : half - 0.15;
      const w = m.toWorld(g, center.cx + dx * dist, center.cy + dy * dist);
      expect(m.pick(w.x, w.y) === 4).toBe(kind === 1);
    });
  });

  it('scatter keeps pieces off the board and tidy keeps groups', () => {
    const m = make(10, 10, 3);
    const rng = mulberry32(1);
    m.setGroups(
      scatterPieces(
        m,
        m.pieces.map((p) => p.id),
        { viewAspect: 0.6, rng, randomRotation: true },
      ),
    );
    for (const p of m.pieces) {
      const c = m.pieceCenter(p.id);
      const inside =
        c.x > m.board.x &&
        c.x < m.board.x + m.cut.width &&
        c.y > m.board.y &&
        c.y < m.board.y + m.cut.height;
      expect(inside).toBe(false);
    }
    alignTo(m, 1, 0);
    m.drop(m.groupOf(1).id);
    const before = m.groupOf(0);
    const keepX = before.x;
    m.setGroups(tidy(m, 1.5, rng));
    expect(m.groupOf(0)).toBe(m.groupOf(1));
    expect(m.groupOf(0).x).toBe(keepX);
    expect(m.groupCount).toBe(99);
  });
});
