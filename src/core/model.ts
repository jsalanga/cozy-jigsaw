import { generateCut, type Cut, type CutSpec, type PieceShape } from './cuts';
import { snapFraction } from './difficulty';
import {
  normRot,
  pointInPolygon,
  rotate,
  rotateRect,
  unrotate,
  type Rect,
  type Rot,
  type Vec2,
} from './geom';

/**
 * Piece and group model.
 *
 * Every group carries one rigid transform: world = (x, y) + R(rot) * p, where p is a point in
 * puzzle space (x right, y down, origin at the picture's top-left). All pieces in a group share
 * that transform, so two groups fit together exactly when they have the same rotation and the
 * same translation. The board sits at a fixed translation with rotation 0; a group that snaps
 * there is "placed" and stays put.
 */
export interface Group {
  id: number;
  pieces: number[];
  x: number;
  y: number;
  rot: Rot;
  placed: boolean;
}

export interface SnapResult {
  /** The surviving group after all merges. */
  group: number;
  /** Groups that were merged into `group` (they no longer exist). */
  merged: number[];
  /** True if the result was snapped onto the board on this drop. */
  placed: boolean;
  /** Whether the group moved to align with a neighbour or the board. */
  moved: boolean;
  completed: boolean;
}

export interface GroupState {
  pieces: number[];
  x: number;
  y: number;
  rot: Rot;
  placed: boolean;
}

export class PuzzleModel {
  readonly cut: Cut;
  readonly pieces: readonly PieceShape[];
  readonly rows: number;
  readonly cols: number;
  /** World position of the board (puzzle origin) — the board is centred on the world origin. */
  readonly board: Vec2;
  /** Distance (world units) within which groups snap together. */
  readonly tolerance: number;

  private groups = new Map<number, Group>();
  private pieceGroup: Int32Array;
  /** Group ids from bottom to top. */
  private order: number[] = [];
  private nextId = 0;

  constructor(spec: CutSpec) {
    this.cut = generateCut(spec);
    this.pieces = this.cut.pieces;
    this.rows = spec.rows;
    this.cols = spec.cols;
    this.board = { x: -spec.width / 2, y: -spec.height / 2 };
    this.tolerance = snapFraction(this.pieces.length) * Math.min(this.cut.cellW, this.cut.cellH);
    this.pieceGroup = new Int32Array(this.pieces.length).fill(-1);
    // Default: every piece in its own group, solved position.
    for (const p of this.pieces) {
      this.addGroup({ pieces: [p.id], x: this.board.x, y: this.board.y, rot: 0, placed: false });
    }
  }

  get pieceCount(): number {
    return this.pieces.length;
  }

  private addGroup(s: GroupState): Group {
    const g: Group = {
      id: this.nextId++,
      pieces: [...s.pieces],
      x: s.x,
      y: s.y,
      rot: s.rot,
      placed: s.placed,
    };
    this.groups.set(g.id, g);
    for (const p of g.pieces) this.pieceGroup[p] = g.id;
    if (g.placed) this.order.unshift(g.id);
    else this.order.push(g.id);
    return g;
  }

  /** Replace all groups (used when restoring a save or scattering). Validates input. */
  setGroups(states: GroupState[]): void {
    const seen = new Uint8Array(this.pieces.length);
    for (const s of states) {
      for (const p of s.pieces) {
        if (!Number.isInteger(p) || p < 0 || p >= this.pieces.length || seen[p]) {
          throw new Error('Invalid group state');
        }
        seen[p] = 1;
      }
    }
    if (seen.some((v) => v === 0)) throw new Error('Group state is missing pieces');
    this.groups.clear();
    this.order = [];
    this.pieceGroup.fill(-1);
    this.nextId = 0;
    for (const s of states) if (s.pieces.length) this.addGroup({ ...s, rot: normRot(s.rot) });
  }

  getGroups(): GroupState[] {
    return this.order.map((id) => {
      const g = this.groups.get(id)!;
      return { pieces: [...g.pieces], x: g.x, y: g.y, rot: g.rot, placed: g.placed };
    });
  }

  group(id: number): Group | undefined {
    return this.groups.get(id);
  }

  groupOf(piece: number): Group {
    return this.groups.get(this.pieceGroup[piece]!)!;
  }

  /** Group ids bottom to top. */
  zOrder(): readonly number[] {
    return this.order;
  }

  get groupCount(): number {
    return this.groups.size;
  }

  bringToFront(id: number): void {
    const g = this.groups.get(id);
    if (!g || g.placed) return;
    const i = this.order.indexOf(id);
    if (i >= 0) this.order.splice(i, 1);
    this.order.push(id);
  }

  /** World position of a point given in puzzle space, through a group's transform. */
  toWorld(g: Pick<Group, 'x' | 'y' | 'rot'>, px: number, py: number): Vec2 {
    const r = rotate(px, py, g.rot);
    return { x: g.x + r.x, y: g.y + r.y };
  }

  /** Puzzle-space point under a world point, through a group's transform. */
  toPuzzle(g: Pick<Group, 'x' | 'y' | 'rot'>, wx: number, wy: number): Vec2 {
    return unrotate(wx - g.x, wy - g.y, g.rot);
  }

  /** World-space centre of a piece. */
  pieceCenter(piece: number): Vec2 {
    const p = this.pieces[piece]!;
    return this.toWorld(this.groupOf(piece), p.cx, p.cy);
  }

  moveGroup(id: number, x: number, y: number): void {
    const g = this.groups.get(id);
    if (!g || g.placed) return;
    g.x = x;
    g.y = y;
  }

  /** Rotate a group a quarter turn (clockwise for dir = 1) about a world pivot. */
  rotateGroup(id: number, pivotX: number, pivotY: number, dir: 1 | -1 = 1): void {
    const g = this.groups.get(id);
    if (!g || g.placed) return;
    const q = dir === 1 ? 1 : 3;
    const r = rotate(g.x - pivotX, g.y - pivotY, q);
    g.x = pivotX + r.x;
    g.y = pivotY + r.y;
    g.rot = normRot(g.rot + q);
  }

  /** World-space bounds of a group (from piece outlines). */
  groupBounds(id: number): Rect {
    const g = this.groups.get(id)!;
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const pid of g.pieces) {
      const p = this.pieces[pid]!;
      const b = rotateRect(p.bounds, g.rot);
      const c = this.toWorld(g, p.cx, p.cy);
      minX = Math.min(minX, c.x + b.minX);
      minY = Math.min(minY, c.y + b.minY);
      maxX = Math.max(maxX, c.x + b.maxX);
      maxY = Math.max(maxY, c.y + b.maxY);
    }
    return { minX, minY, maxX, maxY };
  }

  /** Centre of a group's bounds. */
  groupCenter(id: number): Vec2 {
    const b = this.groupBounds(id);
    return { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 };
  }

  /**
   * Find the top-most loose piece under a world point, using the exact outline.
   * Placed (locked) groups are ignored so the table can be panned over them.
   */
  pick(wx: number, wy: number, includePlaced = false): number {
    const { cellW, cellH } = this.cut;
    for (let i = this.order.length - 1; i >= 0; i--) {
      const g = this.groups.get(this.order[i]!)!;
      if (g.placed && !includePlaced) continue;
      const p = this.toPuzzle(g, wx, wy);
      const col = Math.floor(p.x / cellW);
      const row = Math.floor(p.y / cellH);
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const r = row + dr,
            c = col + dc;
          if (r < 0 || c < 0 || r >= this.rows || c >= this.cols) continue;
          const pid = r * this.cols + c;
          if (this.pieceGroup[pid] !== g.id) continue;
          const piece = this.pieces[pid]!;
          const lx = p.x - piece.cx,
            ly = p.y - piece.cy;
          const bb = piece.bounds;
          if (lx < bb.minX || lx > bb.maxX || ly < bb.minY || ly > bb.maxY) continue;
          if (pointInPolygon(piece.poly, lx, ly)) return pid;
        }
      }
    }
    return -1;
  }

  /** Pieces adjacent (in the grid) to the given piece. */
  neighbors(piece: number): number[] {
    const r = Math.floor(piece / this.cols),
      c = piece % this.cols;
    const out: number[] = [];
    if (r > 0) out.push(piece - this.cols);
    if (r < this.rows - 1) out.push(piece + this.cols);
    if (c > 0) out.push(piece - 1);
    if (c < this.cols - 1) out.push(piece + 1);
    return out;
  }

  private merge(into: Group, from: Group): void {
    for (const p of from.pieces) {
      into.pieces.push(p);
      this.pieceGroup[p] = into.id;
    }
    this.groups.delete(from.id);
    const i = this.order.indexOf(from.id);
    if (i >= 0) this.order.splice(i, 1);
  }

  private near(a: Group, b: Group, tol: number): boolean {
    return a.rot === b.rot && Math.hypot(a.x - b.x, a.y - b.y) <= tol;
  }

  /**
   * Where a group would come to rest if it were dropped right now, without changing anything:
   * its own pose, or the pose it would jump to when it snaps onto the board or a neighbour.
   */
  previewDrop(id: number): { x: number; y: number; rot: number; snap: 'board' | 'piece' | null } {
    const g = this.groups.get(id);
    if (!g) return { x: 0, y: 0, rot: 0, snap: null };
    const tol = this.tolerance;
    if (!g.placed && g.rot === 0 && Math.hypot(g.x - this.board.x, g.y - this.board.y) <= tol)
      return { x: this.board.x, y: this.board.y, rot: 0, snap: 'board' };
    for (const pid of g.pieces) {
      for (const n of this.neighbors(pid)) {
        const other = this.groups.get(this.pieceGroup[n]!)!;
        if (other !== g && this.near(g, other, tol))
          return { x: other.x, y: other.y, rot: other.rot, snap: other.placed ? 'board' : 'piece' };
      }
    }
    return { x: g.x, y: g.y, rot: g.rot, snap: null };
  }

  /**
   * Called when a group is released (or rotated). Snaps it onto the board and/or onto any
   * adjacent group whose transform matches within tolerance, merging repeatedly.
   */
  drop(id: number): SnapResult {
    let g = this.groups.get(id);
    if (!g)
      return { group: id, merged: [], placed: false, moved: false, completed: this.isComplete() };
    const startX = g.x,
      startY = g.y;
    const merged: number[] = [];
    let placed = false;
    const tol = this.tolerance;

    if (!g.placed && g.rot === 0 && Math.hypot(g.x - this.board.x, g.y - this.board.y) <= tol) {
      g.x = this.board.x;
      g.y = this.board.y;
      g.placed = true;
      placed = true;
    }

    for (let guard = 0; guard < this.pieces.length; guard++) {
      let target: Group | undefined;
      if (g.placed) {
        // Everything on the board shares one transform: fold placed groups together.
        for (const other of this.groups.values()) {
          if (other !== g && other.placed) {
            target = other;
            break;
          }
        }
      }
      if (!target) {
        for (const pid of g.pieces) {
          for (const n of this.neighbors(pid)) {
            const other = this.groups.get(this.pieceGroup[n]!)!;
            if (other !== g && this.near(g, other, tol)) {
              target = other;
              break;
            }
          }
          if (target) break;
        }
      }
      if (!target) break;
      // The dropped group moves to meet the one already lying still (or the board).
      let keep: Group, gone: Group;
      if (target.placed || !g.placed) {
        keep = target;
        gone = g;
      } else {
        keep = g;
        gone = target;
      }
      if (keep.placed && !gone.placed) placed = true;
      merged.push(gone.id);
      this.merge(keep, gone);
      g = keep;
    }

    if (g.placed) {
      // Keep the board group at the bottom of the stack.
      const i = this.order.indexOf(g.id);
      if (i > 0) {
        this.order.splice(i, 1);
        this.order.unshift(g.id);
      }
    }
    return {
      group: g.id,
      merged,
      placed,
      moved: g.x !== startX || g.y !== startY || merged.length > 0,
      completed: this.isComplete(),
    };
  }

  /** All pieces joined into one group. */
  isComplete(): boolean {
    return this.groups.size === 1;
  }

  /** 0..1: fraction of joins made (and pieces placed). */
  progress(): number {
    const n = this.pieces.length;
    if (n <= 1) return 1;
    return (n - this.groups.size) / (n - 1);
  }

  /** Move the (single, complete) group onto the board. */
  settleOnBoard(): number | undefined {
    if (!this.isComplete()) return undefined;
    const g = this.groups.values().next().value as Group;
    g.x = this.board.x;
    g.y = this.board.y;
    g.rot = 0;
    g.placed = true;
    return g.id;
  }
}
