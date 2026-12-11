import { createStore, del, entries, get, set, clear, type UseStore } from 'idb-keyval';

/**
 * A tiny key-value table on IndexedDB. If IndexedDB is unavailable or failing (some private
 * modes), it silently falls back to memory so the game still works for the session.
 */
export class Table<T> {
  private store: UseStore | null = null;
  private memory = new Map<string, T>();
  private broken = false;

  constructor(dbName: string) {
    try {
      if (typeof indexedDB !== 'undefined') this.store = createStore(dbName, 'kv');
    } catch {
      this.broken = true;
    }
  }

  private get ok(): boolean {
    return !!this.store && !this.broken;
  }

  async get(key: string): Promise<T | undefined> {
    if (this.ok) {
      try {
        return await get<T>(key, this.store!);
      } catch {
        this.broken = true;
      }
    }
    return this.memory.get(key);
  }

  async set(key: string, value: T): Promise<void> {
    this.memory.set(key, value);
    if (this.ok) {
      try {
        await set(key, value, this.store!);
      } catch {
        this.broken = true;
      }
    }
  }

  async delete(key: string): Promise<void> {
    this.memory.delete(key);
    if (this.ok) {
      try {
        await del(key, this.store!);
      } catch {
        this.broken = true;
      }
    }
  }

  async entries(): Promise<[string, T][]> {
    if (this.ok) {
      try {
        return (await entries<string, T>(this.store!)).map(([k, v]) => [String(k), v]);
      } catch {
        this.broken = true;
      }
    }
    return [...this.memory.entries()];
  }

  async clear(): Promise<void> {
    this.memory.clear();
    if (this.ok) {
      try {
        await clear(this.store!);
      } catch {
        this.broken = true;
      }
    }
  }
}

export const savesTable = new Table<unknown>('jigsaw-saves');
export const picturesTable = new Table<unknown>('jigsaw-pictures');
export const kvTable = new Table<unknown>('jigsaw-kv');

let persistAsked = false;
/** Ask the browser to keep our storage (called after the first upload or save). */
export async function requestPersistence(): Promise<void> {
  if (persistAsked) return;
  persistAsked = true;
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return;
    await navigator.storage?.persist?.();
  } catch {
    /* not supported */
  }
}
