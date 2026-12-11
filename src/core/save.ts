import { normRot } from './geom';
import type { GroupState } from './model';

/**
 * Save format. Only the seed and grid are stored; piece shapes are regenerated from them.
 * Bump SAVE_VERSION when the shape of SaveData changes and add a migration in `migrate`.
 */
export const SAVE_VERSION = 1;

export type ImageRef = { kind: 'catalog'; id: string } | { kind: 'user'; id: string };

export interface Helpers {
  ghost: boolean;
  edgesOnly: boolean;
  preview: boolean;
}

export interface SaveData {
  v: typeof SAVE_VERSION;
  /** One save per picture + difficulty. */
  key: string;
  image: ImageRef;
  /** Image size the puzzle was cut for (used to detect a replaced picture). */
  imageWidth: number;
  imageHeight: number;
  target: number;
  seed: number;
  rows: number;
  cols: number;
  width: number;
  height: number;
  rotation: boolean;
  groups: GroupState[];
  elapsedMs: number;
  helpers: Helpers;
  progress: number;
  completed: boolean;
  updatedAt: number;
}

export const imageKey = (ref: ImageRef): string => `${ref.kind}:${ref.id}`;
export const saveKey = (ref: ImageRef, target: number): string => `${imageKey(ref)}|${target}`;
export const bestTimeKey = (ref: ImageRef, rows: number, cols: number, rotation: boolean): string =>
  `${imageKey(ref)}|${rows}x${cols}|${rotation ? 'rot' : 'flat'}`;

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const int = (v: unknown): v is number => Number.isInteger(v);

function parseImageRef(v: unknown): ImageRef | null {
  if (!isObj(v) || typeof v.id !== 'string' || !v.id) return null;
  if (v.kind === 'catalog' || v.kind === 'user') return { kind: v.kind, id: v.id };
  return null;
}

function parseGroups(v: unknown, pieceCount: number): GroupState[] | null {
  if (!Array.isArray(v)) return null;
  const seen = new Uint8Array(pieceCount);
  const out: GroupState[] = [];
  for (const g of v) {
    if (!isObj(g) || !Array.isArray(g.pieces) || !num(g.x) || !num(g.y) || !int(g.rot)) return null;
    const pieces: number[] = [];
    for (const p of g.pieces) {
      if (!int(p) || p < 0 || p >= pieceCount || seen[p]) return null;
      seen[p] = 1;
      pieces.push(p);
    }
    if (!pieces.length) continue;
    out.push({ pieces, x: g.x, y: g.y, rot: normRot(g.rot), placed: g.placed === true });
  }
  if (seen.some((s) => s === 0)) return null;
  return out;
}

/** Upgrade older save objects in place. Returns null when a version can't be migrated. */
function migrate(raw: Record<string, unknown>): Record<string, unknown> | null {
  const v = raw.v;
  if (v === SAVE_VERSION) return raw;
  // No older versions exist yet. Future: if (v === 1) { ...; raw.v = 2; }
  return null;
}

/**
 * Validate an unknown value read from storage. Never throws: returns null for anything
 * corrupt, truncated or from an unknown version.
 */
export function parseSave(input: unknown): SaveData | null {
  try {
    const value = typeof input === 'string' ? (JSON.parse(input) as unknown) : input;
    if (!isObj(value)) return null;
    const raw = migrate({ ...value });
    if (!raw) return null;
    const image = parseImageRef(raw.image);
    if (!image) return null;
    const { rows, cols, seed, target } = raw;
    if (!int(rows) || !int(cols) || rows < 1 || cols < 1 || rows * cols < 2 || rows * cols > 2000)
      return null;
    if (!int(seed) || !int(target)) return null;
    if (!num(raw.width) || !num(raw.height) || raw.width <= 0 || raw.height <= 0) return null;
    if (!num(raw.imageWidth) || !num(raw.imageHeight)) return null;
    const groups = parseGroups(raw.groups, rows * cols);
    if (!groups) return null;
    const h = isObj(raw.helpers) ? raw.helpers : {};
    return {
      v: SAVE_VERSION,
      key: saveKey(image, target),
      image,
      imageWidth: raw.imageWidth,
      imageHeight: raw.imageHeight,
      target,
      seed: seed >>> 0,
      rows,
      cols,
      width: raw.width,
      height: raw.height,
      rotation: raw.rotation === true,
      groups,
      elapsedMs: num(raw.elapsedMs) && raw.elapsedMs >= 0 ? raw.elapsedMs : 0,
      helpers: {
        ghost: h.ghost === true,
        edgesOnly: h.edgesOnly === true,
        preview: h.preview === true,
      },
      progress: num(raw.progress) ? Math.min(1, Math.max(0, raw.progress)) : 0,
      completed: raw.completed === true,
      updatedAt: num(raw.updatedAt) ? raw.updatedAt : 0,
    };
  } catch {
    return null;
  }
}

/** Plain JSON-safe copy of a save. */
export function serializeSave(s: SaveData): SaveData {
  return JSON.parse(JSON.stringify(s)) as SaveData;
}
