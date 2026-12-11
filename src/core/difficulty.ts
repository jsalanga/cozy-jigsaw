/** Target piece counts offered to players, grouped loosely by audience. */
export type DifficultyGroup = 'little' | 'kids' | 'family' | 'challenge';

export interface Difficulty {
  target: number;
  group: DifficultyGroup;
}

export const DIFFICULTIES: readonly Difficulty[] = [
  { target: 6, group: 'little' },
  { target: 12, group: 'little' },
  { target: 24, group: 'kids' },
  { target: 48, group: 'kids' },
  { target: 100, group: 'family' },
  { target: 150, group: 'family' },
  { target: 200, group: 'challenge' },
  { target: 300, group: 'challenge' },
];

export const GROUP_LABELS: Record<DifficultyGroup, string> = {
  little: 'Little kids',
  kids: 'Kids',
  family: 'Family',
  challenge: 'Challenge',
};

export interface Grid {
  rows: number;
  cols: number;
}

/**
 * Pick rows x cols for an image of the given aspect ratio (width / height) so pieces
 * are close to square and the count is as close as possible to `target`.
 */
export function chooseGrid(aspect: number, target: number): Grid {
  const a = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  const t = Math.max(2, Math.round(target));
  let best: Grid = { rows: 1, cols: 2 };
  let bestScore = Infinity;
  const max = Math.ceil(Math.sqrt(t * 4)) + 2;
  for (let rows = 1; rows <= max; rows++) {
    for (let cols = 1; cols <= max * 2; cols++) {
      const n = rows * cols;
      if (n < 2) continue;
      if (t >= 6 && (rows < 2 || cols < 2)) continue;
      const pieceAspect = (a * rows) / cols; // piece width / piece height
      const countErr = Math.abs(Math.log(n / t));
      const shapeErr = Math.abs(Math.log(pieceAspect));
      // Piece squareness matters, but the count should stay recognisably close.
      const score = countErr * 2 + shapeErr * 1.2 + (shapeErr > 0.45 ? 5 : 0);
      if (score < bestScore - 1e-9) {
        bestScore = score;
        best = { rows, cols };
      }
    }
  }
  return best;
}

/** Snap tolerance as a fraction of a piece's size: generous for few pieces, tighter for many. */
export function snapFraction(pieceCount: number): number {
  const n = Math.max(2, pieceCount);
  // 6 pieces -> ~0.42, 24 -> ~0.33, 100 -> ~0.25, 300 -> ~0.2
  const f = 0.42 - 0.075 * Math.log2(n / 6);
  return Math.min(0.45, Math.max(0.18, f));
}

/** Defaults that depend on the piece count. */
export const ghostDefault = (target: number): boolean => target <= 24;
export const timerHiddenDefault = (target: number): boolean => target <= 24;
