export interface CatalogManifest {
  version: number;
  categories: { id: string; title: string; order: number }[];
  images: unknown[];
}
export function buildCatalog(options?: {
  catalogDir?: string;
  outDir?: string;
  log?: (msg: string) => void;
  warn?: (msg: string) => void;
}): Promise<CatalogManifest>;
export function titleFromName(name: string): string;
export function slugify(name: string): string;
