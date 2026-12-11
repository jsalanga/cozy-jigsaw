import { kvTable } from './db';

/** Best times keyed by picture + grid + rotation (see bestTimeKey). */
export async function getBestTimes(): Promise<Record<string, number>> {
  const v = await kvTable.get('bestTimes');
  if (!v || typeof v !== 'object') return {};
  const out: Record<string, number> = {};
  for (const [k, t] of Object.entries(v as Record<string, unknown>)) {
    if (typeof t === 'number' && Number.isFinite(t) && t > 0) out[k] = t;
  }
  return out;
}

/** Record a time; returns true if it is a new best. */
export async function recordTime(
  key: string,
  ms: number,
): Promise<{ best: number; isNew: boolean; previous?: number }> {
  const all = await getBestTimes();
  const prev = all[key];
  if (prev === undefined || ms < prev) {
    all[key] = ms;
    await kvTable.set('bestTimes', all);
    return { best: ms, isNew: true, previous: prev };
  }
  return { best: prev, isNew: false, previous: prev };
}

/** Image keys (e.g. "catalog:animals/fox") with at least one finished puzzle. */
export async function getCompleted(): Promise<Set<string>> {
  const v = await kvTable.get('completed');
  return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
}

export async function markCompleted(imageKey: string): Promise<void> {
  const s = await getCompleted();
  s.add(imageKey);
  await kvTable.set('completed', [...s]);
}

export async function forgetImage(imageKey: string): Promise<void> {
  const s = await getCompleted();
  if (s.delete(imageKey)) await kvTable.set('completed', [...s]);
  const all = await getBestTimes();
  let changed = false;
  for (const k of Object.keys(all)) {
    if (k.startsWith(`${imageKey}|`)) {
      delete all[k];
      changed = true;
    }
  }
  if (changed) await kvTable.set('bestTimes', all);
}
