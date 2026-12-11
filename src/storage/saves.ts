import { parseSave, type SaveData } from '../core/save';
import { requestPersistence, savesTable } from './db';

const STASH = 'jigsaw:pendingSave:';

/**
 * Synchronous last-moment copy for page unload, where an IndexedDB write might not finish.
 * It is folded back into IndexedDB on the next start.
 */
export function stashSave(s: SaveData): void {
  try {
    localStorage.setItem(STASH + s.key, JSON.stringify(s));
  } catch {
    /* storage full or unavailable */
  }
}

async function applyStashed(): Promise<void> {
  let keys: string[] = [];
  try {
    keys = Object.keys(localStorage).filter((k) => k.startsWith(STASH));
  } catch {
    return;
  }
  for (const k of keys) {
    const s = parseSave(localStorage.getItem(k));
    localStorage.removeItem(k);
    if (!s) continue;
    const current = parseSave(await savesTable.get(s.key));
    if (!current || current.updatedAt <= s.updatedAt) await savesTable.set(s.key, s);
  }
}

export function clearStashed(key: string): void {
  try {
    localStorage.removeItem(STASH + key);
  } catch {
    /* ignore */
  }
}

export async function listSaves(): Promise<SaveData[]> {
  await applyStashed();
  const out: SaveData[] = [];
  for (const [key, raw] of await savesTable.entries()) {
    const s = parseSave(raw);
    if (!s || s.key !== key) {
      // Corrupt or outdated: drop it quietly.
      await savesTable.delete(key);
      continue;
    }
    out.push(s);
  }
  return out.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getSave(key: string): Promise<SaveData | null> {
  await applyStashed();
  const raw = await savesTable.get(key);
  if (raw === undefined) return null;
  const s = parseSave(raw);
  if (!s) await savesTable.delete(key);
  return s;
}

export async function putSave(s: SaveData): Promise<void> {
  await savesTable.set(s.key, JSON.parse(JSON.stringify(s)));
  void requestPersistence();
}

export async function deleteSave(key: string): Promise<void> {
  clearStashed(key);
  await savesTable.delete(key);
}
