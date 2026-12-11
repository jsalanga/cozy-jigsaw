import { describe, expect, it } from 'vitest';
import { puzzleSize } from '../src/core/cuts';
import { PuzzleModel } from '../src/core/model';
import { mulberry32 } from '../src/core/prng';
import { scatterPieces } from '../src/core/scatter';
import { parseSave, saveKey, SAVE_VERSION, type SaveData } from '../src/core/save';

function sample(): SaveData {
  const rows = 4,
    cols = 5,
    seed = 987;
  const size = puzzleSize(cols, 5 / 4);
  const m = new PuzzleModel({ rows, cols, seed, ...size });
  m.setGroups(
    scatterPieces(
      m,
      m.pieces.map((p) => p.id),
      { viewAspect: 1, rng: mulberry32(2), randomRotation: true },
    ),
  );
  const image = { kind: 'catalog' as const, id: 'animals/fox' };
  return {
    v: SAVE_VERSION,
    key: saveKey(image, 20),
    image,
    imageWidth: 1600,
    imageHeight: 1280,
    target: 20,
    seed,
    rows,
    cols,
    ...size,
    rotation: true,
    groups: m.getGroups(),
    elapsedMs: 12345,
    helpers: { ghost: true, edgesOnly: false, preview: false },
    progress: m.progress(),
    completed: false,
    updatedAt: 1700000000000,
  };
}

describe('save format', () => {
  it('round-trips through JSON and regenerates the same puzzle', () => {
    const s = sample();
    const back = parseSave(JSON.stringify(s));
    expect(back).toEqual(s);
    const m1 = new PuzzleModel({
      rows: s.rows,
      cols: s.cols,
      seed: s.seed,
      width: s.width,
      height: s.height,
    });
    const m2 = new PuzzleModel({
      rows: back!.rows,
      cols: back!.cols,
      seed: back!.seed,
      width: back!.width,
      height: back!.height,
    });
    m2.setGroups(back!.groups);
    m1.setGroups(s.groups);
    expect(m2.getGroups()).toEqual(m1.getGroups());
    expect(Array.from(m2.pieces[7]!.path)).toEqual(Array.from(m1.pieces[7]!.path));
  });

  it('rejects corrupt saves without throwing', () => {
    const s = sample();
    const bad: unknown[] = [
      null,
      undefined,
      42,
      'not json {',
      '{"v":1}',
      [],
      { ...s, v: 999 },
      { ...s, rows: -1 },
      { ...s, rows: 1e6, cols: 1e6 },
      { ...s, image: { kind: 'web', id: 'x' } },
      { ...s, groups: [] },
      { ...s, groups: [...s.groups, { pieces: [0], x: 0, y: 0, rot: 0 }] }, // duplicate
      { ...s, groups: s.groups.slice(1) }, // missing pieces
      { ...s, groups: [{ pieces: ['a'], x: 0, y: 0, rot: 0 }] },
      { ...s, groups: [{ ...s.groups[0], x: NaN }, ...s.groups.slice(1)] },
      { ...s, width: 0 },
      { ...s, seed: 'x' },
    ];
    for (const b of bad) expect(parseSave(b)).toBeNull();
  });

  it('repairs soft fields', () => {
    const s = sample() as unknown as Record<string, unknown>;
    const back = parseSave({
      ...s,
      elapsedMs: -5,
      helpers: 'nope',
      progress: 7,
      groups: (s.groups as { rot: number }[]).map((g) => ({ ...g, rot: 5 })),
    });
    expect(back).not.toBeNull();
    expect(back!.elapsedMs).toBe(0);
    expect(back!.helpers).toEqual({ ghost: false, edgesOnly: false, preview: false });
    expect(back!.progress).toBe(1);
    expect(back!.groups.every((g) => g.rot === 1)).toBe(true);
  });
});
