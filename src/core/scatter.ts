import { normRot, rectsOverlap, rotate, type Rect, type Rot, type Vec2 } from './geom';
import type { GroupState, PuzzleModel } from './model';
import { shuffle, type Rng } from './prng';

export interface ScatterOptions {
  /** Width / height of the screen, so the spread roughly fills the view. */
  viewAspect: number;
  rng: Rng;
  /** World rects (besides the board) that slots must not overlap. */
  avoid?: Rect[];
  /** Random offset as a fraction of slot spacing (0 for a neat grid). */
  jitter?: number;
}

/**
 * Slot centres around the board for `count` loose pieces, nearest rings first, shaped to the
 * view's aspect ratio so the board plus pieces fit the screen nicely.
 */
export function scatterSlots(model: PuzzleModel, count: number, opts: ScatterOptions): Vec2[] {
  const { cellW, cellH, width, height } = model.cut;
  const cell = Math.max(cellW, cellH);
  const spacing = cell * 1.42;
  const half = cell * 0.8; // half-extent of a piece including tabs
  const gap = cell * 0.12;
  const bx = model.board.x,
    by = model.board.y;
  const boardRect: Rect = {
    minX: bx - gap,
    minY: by - gap,
    maxX: bx + width + gap,
    maxY: by + height + gap,
  };
  const cx = bx + width / 2,
    cy = by + height / 2;
  const hw = width / 2,
    hh = height / 2;
  const va = Number.isFinite(opts.viewAspect) && opts.viewAspect > 0 ? opts.viewAspect : 1;
  const ex = va >= hw / hh ? hh * va : hw;
  const ey = va >= hw / hh ? hh : hw / va;
  const avoid = opts.avoid ?? [];

  let k = Math.ceil(Math.max(width, height) / spacing / 2) + 2;
  for (;;) {
    const slots: { p: Vec2; d: number; tie: number }[] = [];
    // Offset the grid so slots sit symmetrically around the board.
    const ox = cx + ((width / 2 + gap + half) % spacing);
    const oy = cy + ((height / 2 + gap + half) % spacing);
    for (let i = -k; i <= k; i++) {
      for (let j = -k; j <= k; j++) {
        const x = ox + i * spacing,
          y = oy + j * spacing;
        const r: Rect = { minX: x - half, minY: y - half, maxX: x + half, maxY: y + half };
        if (rectsOverlap(r, boardRect)) continue;
        if (avoid.some((a) => rectsOverlap(r, a))) continue;
        const d = Math.max(Math.abs(x - cx) / ex, Math.abs(y - cy) / ey);
        slots.push({ p: { x, y }, d, tie: Math.atan2(y - cy, x - cx) });
      }
    }
    if (slots.length >= count || k > 400) {
      slots.sort((a, b) => a.d - b.d || a.tie - b.tie);
      const chosen = slots.slice(0, count).map((s) => s.p);
      const j = (opts.jitter ?? 0) * spacing;
      if (j > 0) {
        for (const p of chosen) {
          p.x += (opts.rng() - 0.5) * j;
          p.y += (opts.rng() - 0.5) * j;
        }
      }
      return shuffle(chosen, opts.rng);
    }
    k = Math.ceil(k * 1.5);
  }
}

/** Single-piece group states spread around the board (optionally at random quarter turns). */
export function scatterPieces(
  model: PuzzleModel,
  pieceIds: number[],
  opts: ScatterOptions & { randomRotation: boolean; keepRotation?: Map<number, Rot> },
): GroupState[] {
  const slots = scatterSlots(model, pieceIds.length, opts);
  return pieceIds.map((pid, i) => {
    const piece = model.pieces[pid]!;
    const rot: Rot =
      opts.keepRotation?.get(pid) ??
      (opts.randomRotation ? normRot(Math.floor(opts.rng() * 4)) : 0);
    const c = rotate(piece.cx, piece.cy, rot);
    const s = slots[i]!;
    return { pieces: [pid], x: s.x - c.x, y: s.y - c.y, rot, placed: false };
  });
}

/** Re-lay every loose single piece neatly; multi-piece groups and the board stay put. */
export function tidy(model: PuzzleModel, viewAspect: number, rng: Rng): GroupState[] {
  const groups = model.getGroups();
  const keep: GroupState[] = [];
  const loose: number[] = [];
  const keepRot = new Map<number, Rot>();
  const avoid: Rect[] = [];
  for (const id of model.zOrder()) {
    const g = model.group(id)!;
    if (g.pieces.length === 1 && !g.placed) {
      loose.push(g.pieces[0]!);
      keepRot.set(g.pieces[0]!, g.rot);
    } else {
      if (!g.placed) avoid.push(model.groupBounds(id));
    }
  }
  for (const g of groups) if (!(g.pieces.length === 1 && !g.placed)) keep.push(g);
  loose.sort((a, b) => a - b);
  const spread = scatterPieces(model, loose, {
    viewAspect,
    rng,
    avoid,
    jitter: 0,
    randomRotation: false,
    keepRotation: keepRot,
  });
  return [...keep, ...spread];
}
