import { parseSave, type SaveData } from '../core/save';
import { requestPersistence, savesTable } from './db';

export async function listSaves(): Promise<SaveData[]> {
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

export const deleteSave = (key: string): Promise<void> => savesTable.delete(key);
