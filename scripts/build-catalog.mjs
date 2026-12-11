// Builds the picture catalog from the drop-in `catalog/` folder.
//
//   catalog/<category>/<name>.(jpg|jpeg|png|webp)   -> one puzzle picture
//   catalog/meta.json                               -> optional overrides
//   catalog/<category>/meta.json                    -> optional per-folder overrides
//
// Output (into public/catalog/, which Vite serves in dev and copies into dist/):
//   full/<id>-<hash>.webp     max 2048 px on the long side
//   thumbs/<id>-<hash>.webp   about 400 px on the long side
//   catalog.json              the manifest the app reads
//
// Missing or broken metadata never fails the build; it only prints a warning.
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile, mkdir, rm, stat } from 'node:fs/promises';
import { join, extname, basename, dirname, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const FULL_MAX = 2048;
const THUMB_MAX = 400;
// Bump when the processing pipeline changes so cached outputs are rebuilt.
const PIPELINE_VERSION = '1';

const SMALL_WORDS = new Set([
  'a',
  'an',
  'and',
  'at',
  'by',
  'for',
  'in',
  'of',
  'on',
  'or',
  'the',
  'to',
  'with',
]);

export const titleFromName = (name) =>
  name
    .replace(/\.[^.]+$/, '')
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((w, i) =>
      i > 0 && SMALL_WORDS.has(w.toLowerCase())
        ? w.toLowerCase()
        : w.charAt(0).toUpperCase() + w.slice(1),
    )
    .join(' ');

export const slugify = (name) =>
  name
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'picture';

async function readJson(file, warn) {
  try {
    const text = await readFile(file, 'utf8');
    const data = JSON.parse(text);
    if (data && typeof data === 'object') return data;
    warn(`${relative(ROOT, file)} is not a JSON object; ignoring it.`);
  } catch (err) {
    if (err && err.code === 'ENOENT') return null;
    warn(`Could not read ${relative(ROOT, file)} (${err.message}); ignoring it.`);
  }
  return null;
}

const asObj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const asStr = (v) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
const asNum = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

export async function buildCatalog({
  catalogDir = join(ROOT, 'catalog'),
  outDir = join(ROOT, 'public', 'catalog'),
  log = console.log,
  warn = (m) => console.warn(`[catalog] warning: ${m}`),
} = {}) {
  const started = Date.now();
  await mkdir(join(outDir, 'full'), { recursive: true });
  await mkdir(join(outDir, 'thumbs'), { recursive: true });

  const rootMeta = asObj(await readJson(join(catalogDir, 'meta.json'), warn));
  const rootImages = asObj(rootMeta.images);
  const rootCats = asObj(rootMeta.categories);

  /** @type {{file:string, rel:string, catId:string}[]} */
  const sources = [];
  let entries = [];
  try {
    entries = await readdir(catalogDir, { withFileTypes: true });
  } catch {
    warn('No catalog/ folder found; the catalog will be empty.');
  }
  const folderMeta = new Map();
  for (const e of entries) {
    if (e.name.startsWith('.')) continue;
    if (e.isDirectory()) {
      const dir = join(catalogDir, e.name);
      folderMeta.set(e.name, asObj(await readJson(join(dir, 'meta.json'), warn)));
      for (const f of await readdir(dir, { withFileTypes: true })) {
        if (f.name.startsWith('.') || f.name === 'meta.json') continue;
        if (f.isDirectory()) {
          warn(`Nested folder catalog/${e.name}/${f.name} is ignored (use one level of folders).`);
          continue;
        }
        const rel = `${e.name}/${f.name}`;
        if (!IMAGE_EXT.has(extname(f.name).toLowerCase())) {
          warn(`Skipping catalog/${rel}: not a jpg, jpeg, png or webp file.`);
          continue;
        }
        sources.push({ file: join(dir, f.name), rel, catId: e.name });
      }
    } else if (e.name !== 'meta.json') {
      if (!IMAGE_EXT.has(extname(e.name).toLowerCase())) {
        if (!/^readme/i.test(e.name)) warn(`Skipping catalog/${e.name}: not a supported image.`);
        continue;
      }
      sources.push({ file: join(catalogDir, e.name), rel: e.name, catId: 'pictures' });
    }
  }

  // Processing cache lives outside the served folder so it never ships.
  await mkdir(join(ROOT, '.catalog-cache'), { recursive: true });
  const cacheFile = join(
    ROOT,
    '.catalog-cache',
    `${createHash('sha1').update(outDir).digest('hex').slice(0, 8)}.json`,
  );
  const cache = asObj(await readJson(cacheFile, () => {}));
  const newCache = {};
  const images = [];
  const keep = new Set(['catalog.json']);
  const usedIds = new Set();

  for (const src of sources.sort((a, b) => a.rel.localeCompare(b.rel))) {
    const fm = folderMeta.get(src.catId) ?? {};
    const fname = basename(src.rel);
    const meta = {
      ...asObj(rootImages[src.rel]),
      ...asObj(fm[fname]),
      ...asObj(asObj(fm.images)[fname]),
    };
    let id = `${slugify(src.catId)}/${slugify(fname)}`;
    while (usedIds.has(id)) id += '-2';
    usedIds.add(id);
    const flatId = id.replace('/', '--');
    try {
      const buf = await readFile(src.file);
      const hash = createHash('sha256')
        .update(PIPELINE_VERSION)
        .update(buf)
        .digest('hex')
        .slice(0, 10);
      const fullName = `full/${flatId}-${hash}.webp`;
      const thumbName = `thumbs/${flatId}-${hash}.webp`;
      let info = cache[`${fullName}`];
      const exists = async (p) => !!(await stat(join(outDir, p)).catch(() => null));
      if (!info || !(await exists(fullName)) || !(await exists(thumbName))) {
        const base = sharp(buf, { failOn: 'error' }).rotate(); // honour EXIF orientation
        const full = await base
          .clone()
          .resize(FULL_MAX, FULL_MAX, { fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 86 })
          .toBuffer({ resolveWithObject: true });
        await writeFile(join(outDir, fullName), full.data);
        const thumb = await base
          .clone()
          .resize(THUMB_MAX, THUMB_MAX, { fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 78 })
          .toBuffer({ resolveWithObject: true });
        await writeFile(join(outDir, thumbName), thumb.data);
        info = { width: full.info.width, height: full.info.height, bytes: full.data.length };
        log(`[catalog] processed ${src.rel}`);
      }
      newCache[fullName] = info;
      keep.add(fullName);
      keep.add(thumbName);
      const credit = asStr(meta.credit);
      images.push({
        id,
        title: asStr(meta.title) ?? titleFromName(fname),
        category: slugify(src.catId),
        width: info.width,
        height: info.height,
        bytes: info.bytes,
        full: `catalog/${fullName}`,
        thumb: `catalog/${thumbName}`,
        order: asNum(meta.order) ?? 1000,
        ...(credit ? { credit } : {}),
      });
    } catch (err) {
      warn(`Could not process catalog/${src.rel} (${err.message}); skipping it.`);
    }
  }

  const catIds = [...new Set(images.map((i) => i.category))];
  const categories = catIds
    .map((cid) => {
      const raw = entries.find((e) => e.isDirectory() && slugify(e.name) === cid)?.name ?? cid;
      const m = {
        ...asObj(rootCats[raw]),
        ...asObj(rootCats[cid]),
        ...asObj(asObj(folderMeta.get(raw))._category),
        ...asObj(asObj(folderMeta.get(raw)).category),
      };
      return {
        id: cid,
        title: asStr(m.title) ?? titleFromName(raw),
        order: asNum(m.order) ?? 1000,
      };
    })
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));

  images.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
  const manifest = { version: 1, categories, images };
  await writeFile(join(outDir, 'catalog.json'), JSON.stringify(manifest));
  await writeFile(cacheFile, JSON.stringify(newCache));

  // Remove outputs for pictures that were deleted or changed.
  for (const sub of ['full', 'thumbs']) {
    for (const f of await readdir(join(outDir, sub))) {
      if (!keep.has(`${sub}/${f}`)) await rm(join(outDir, sub, f), { force: true });
    }
  }
  log(
    `[catalog] ${images.length} picture(s) in ${categories.length} categor${categories.length === 1 ? 'y' : 'ies'} (${Date.now() - started} ms)`,
  );
  return manifest;
}

// CLI: `node scripts/build-catalog.mjs [outDir]`
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const outArg = process.argv[2];
  await buildCatalog(outArg ? { outDir: join(process.cwd(), outArg) } : {});
}
