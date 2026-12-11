import { picturesTable, requestPersistence } from './db';

export interface UserPicture {
  id: string;
  title: string;
  created: number;
  width: number;
  height: number;
  image: Blob;
  thumb: Blob;
}

const isPic = (v: unknown): v is UserPicture => {
  if (!v || typeof v !== 'object') return false;
  const p = v as Record<string, unknown>;
  return (
    typeof p.id === 'string' &&
    typeof p.width === 'number' &&
    typeof p.height === 'number' &&
    p.image instanceof Blob &&
    p.thumb instanceof Blob
  );
};

export async function listPictures(): Promise<UserPicture[]> {
  const out: UserPicture[] = [];
  for (const [, v] of await picturesTable.entries()) if (isPic(v)) out.push(v);
  return out.sort((a, b) => b.created - a.created);
}

export async function getPicture(id: string): Promise<UserPicture | null> {
  const v = await picturesTable.get(id);
  return isPic(v) ? v : null;
}

export async function addPicture(p: UserPicture): Promise<void> {
  await picturesTable.set(p.id, p);
  void requestPersistence();
}

export const deletePicture = (id: string): Promise<void> => picturesTable.delete(id);
