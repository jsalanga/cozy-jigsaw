import { assetUrl, loadCatalog, type Catalog } from './catalog';
import { puzzleSize } from './core/cuts';
import { chooseGrid, ghostDefault } from './core/difficulty';
import { randomSeed } from './core/prng';
import {
  bestTimeKey,
  imageKey,
  SAVE_VERSION,
  saveKey,
  type ImageRef,
  type SaveData,
} from './core/save';
import { loadForTexture } from './images';
import { deletePicture, getPicture, listPictures, type UserPicture } from './storage/pictures';
import { forgetImage, getBestTimes, getCompleted } from './storage/records';
import { deleteSave, getSave, listSaves, putSave } from './storage/saves';
import { loadSettings, saveSettings, type Settings } from './storage/settings';
import { setHaptics, sfx } from './audio/sfx';
import { h } from './ui/dom';
import { renderHome } from './ui/home';
import { renderSetup } from './ui/setup';
import { PlayView } from './ui/play';
import { openSettings } from './ui/settingsSheet';
import { toast } from './ui/widgets';
import { maybeShowInstallSheet } from './ui/install';
import { cacheCatalogResponse, prefetchCatalog } from './pwa';

/** Everything the UI needs to know about one picture, catalog or user. */
export interface PictureInfo {
  ref: ImageRef;
  key: string;
  title: string;
  width: number;
  height: number;
  thumb: string;
  credit?: string;
  category?: string;
  load: () => Promise<Blob>;
}

type Screen =
  | { name: 'home' }
  | { name: 'setup'; picture: PictureInfo }
  | { name: 'play'; picture: PictureInfo; target: number };

export class App {
  readonly root: HTMLElement;
  settings!: Settings;
  catalog: Catalog = { categories: [], images: [] };
  userPictures: UserPicture[] = [];
  saves: SaveData[] = [];
  bests: Record<string, number> = {};
  completed = new Set<string>();
  private thumbUrls = new Map<string, string>();
  private screen: Screen = { name: 'home' };
  private view: HTMLElement | null = null;
  play: PlayView | null = null;
  private depth = 0;

  constructor(root: HTMLElement) {
    this.root = root;
  }

  async start(): Promise<void> {
    this.settings = await loadSettings();
    this.applySettings();
    await this.refresh();
    history.replaceState({ depth: 0 }, '');
    window.addEventListener('popstate', this.onPop);
    this.render();
    void maybeShowInstallSheet(this);
    void prefetchCatalog(this.catalog);
  }

  /** Reload catalog, pictures, saves and records; prune saves for missing pictures. */
  async refresh(): Promise<void> {
    const [catalog, pics, saves, bests, completed] = await Promise.all([
      loadCatalog(),
      listPictures(),
      listSaves(),
      getBestTimes(),
      getCompleted(),
    ]);
    this.catalog = catalog;
    this.userPictures = pics;
    this.bests = bests;
    this.completed = completed;
    const kept: SaveData[] = [];
    for (const s of saves) {
      const pic = this.pictureFor(s.image);
      const aspectChanged =
        pic && Math.abs(pic.width / pic.height - s.imageWidth / s.imageHeight) > 0.01;
      // A catalog image that disappeared (or changed shape): drop the save quietly.
      if (!pic || aspectChanged || s.completed) {
        await deleteSave(s.key);
        continue;
      }
      kept.push(s);
    }
    this.saves = kept;
  }

  // ------------------------------------------------------------------ pictures

  private thumbFor(id: string, blob: Blob): string {
    let u = this.thumbUrls.get(id);
    if (!u) {
      u = URL.createObjectURL(blob);
      this.thumbUrls.set(id, u);
    }
    return u;
  }

  pictureFor(ref: ImageRef): PictureInfo | null {
    if (ref.kind === 'catalog') {
      const c = this.catalog.images.find((i) => i.id === ref.id);
      if (!c) return null;
      return {
        ref,
        key: imageKey(ref),
        title: c.title,
        width: c.width,
        height: c.height,
        thumb: assetUrl(c.thumb),
        credit: c.credit,
        category: c.category,
        load: async () => {
          const url = new URL(assetUrl(c.full), location.href).href;
          const res = await fetch(url);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          void cacheCatalogResponse(url, res.clone());
          return res.blob();
        },
      };
    }
    const p = this.userPictures.find((u) => u.id === ref.id);
    if (!p) return null;
    return {
      ref,
      key: imageKey(ref),
      title: p.title,
      width: p.width,
      height: p.height,
      thumb: this.thumbFor(p.id, p.thumb),
      load: async () => (await getPicture(p.id))?.image ?? p.image,
    };
  }

  catalogPictures(): PictureInfo[] {
    return this.catalog.images
      .map((c) => this.pictureFor({ kind: 'catalog', id: c.id })!)
      .filter(Boolean);
  }

  myPictures(): PictureInfo[] {
    return this.userPictures
      .map((u) => this.pictureFor({ kind: 'user', id: u.id })!)
      .filter(Boolean);
  }

  savesFor(pic: PictureInfo): SaveData[] {
    return this.saves.filter((s) => imageKey(s.image) === pic.key);
  }

  async removeUserPicture(pic: PictureInfo): Promise<void> {
    await deletePicture(pic.ref.id);
    for (const s of this.savesFor(pic)) await deleteSave(s.key);
    await forgetImage(pic.key);
    const u = this.thumbUrls.get(pic.ref.id);
    if (u) URL.revokeObjectURL(u);
    this.thumbUrls.delete(pic.ref.id);
    await this.refresh();
    this.render();
  }

  // ------------------------------------------------------------------ settings

  applySettings(): void {
    sfx.muted = !this.settings.sound;
    setHaptics(this.settings.haptics);
    this.play?.applySettings();
  }

  async updateSettings(patch: Partial<Settings>): Promise<void> {
    this.settings = { ...this.settings, ...patch };
    this.applySettings();
    await saveSettings(this.settings);
  }

  openSettings(): void {
    openSettings(this);
  }

  // ------------------------------------------------------------------ navigation

  private push(screen: Screen): void {
    this.depth++;
    history.pushState({ depth: this.depth }, '');
    this.screen = screen;
    this.render();
  }

  /** Go back one screen (from UI buttons). */
  back(): void {
    if (this.depth > 0) history.back();
    else this.goHome();
  }

  private onPop = (e: PopStateEvent): void => {
    const d = (e.state as { depth?: number } | null)?.depth ?? 0;
    this.depth = d;
    if (this.screen.name === 'play') {
      const pic = this.screen.picture;
      this.leavePlay();
      this.screen = d >= 1 ? { name: 'setup', picture: pic } : { name: 'home' };
    } else if (this.screen.name === 'setup') {
      this.screen = { name: 'home' };
    }
    void this.refresh().then(() => this.render());
  };

  goHome(): void {
    this.leavePlay();
    this.screen = { name: 'home' };
    if (this.depth > 0) {
      const n = this.depth;
      this.depth = 0;
      history.go(-n);
    }
    void this.refresh().then(() => this.render());
  }

  openPicture(pic: PictureInfo): void {
    sfx.unlock();
    this.push({ name: 'setup', picture: pic });
  }

  private leavePlay(): void {
    if (this.play) {
      this.play.dispose();
      this.play = null;
    }
    document.body.classList.remove('is-playing');
  }

  render(): void {
    if (this.screen.name === 'play') return; // the play view manages itself
    this.view?.remove();
    const v =
      this.screen.name === 'home' ? renderHome(this) : renderSetup(this, this.screen.picture);
    const sameScreen = this.view?.dataset.screen === `${this.screen.name}`;
    v.dataset.screen = this.screen.name;
    this.view = v;
    this.root.appendChild(v);
    if (!sameScreen) window.scrollTo(0, 0);
    v.querySelector<HTMLElement>('[data-autofocus]')?.focus({ preventScroll: true });
  }

  // ------------------------------------------------------------------ play

  /** Start or resume a puzzle. `fresh` discards any save for this picture + size. */
  async startPuzzle(
    pic: PictureInfo,
    target: number,
    opts: { rotation?: boolean; fresh?: boolean } = {},
  ): Promise<void> {
    sfx.unlock();
    if (!webglAvailable()) {
      showNoWebGL(this.root);
      return;
    }
    const key = saveKey(pic.ref, target);
    let save = opts.fresh ? null : await getSave(key);
    if (save && (save.imageWidth !== pic.width || save.imageHeight !== pic.height)) save = null;
    const isNew = !save;
    if (!save) {
      const aspect = pic.width / pic.height;
      const { rows, cols } = chooseGrid(aspect, target);
      save = {
        v: SAVE_VERSION,
        key,
        image: pic.ref,
        imageWidth: pic.width,
        imageHeight: pic.height,
        target,
        seed: randomSeed(),
        rows,
        cols,
        ...puzzleSize(cols, aspect),
        rotation: opts.rotation ?? this.settings.rotation,
        groups: [],
        elapsedMs: 0,
        helpers: { ghost: ghostDefault(target), edgesOnly: false, preview: false },
        progress: 0,
        completed: false,
        updatedAt: Date.now(),
      };
    }
    let image: TexImageSource;
    const loading = h(
      'div',
      { class: 'loading', role: 'status' },
      h('div', { class: 'spinner' }),
      'Getting the pieces ready…',
    );
    document.body.appendChild(loading);
    try {
      image = await loadForTexture(await pic.load());
    } catch {
      loading.remove();
      toast('That picture could not be loaded. Check your connection and try again.');
      return;
    }
    loading.remove();
    this.view?.remove();
    this.view = null;
    this.leavePlay();
    const wasPlaying = this.screen.name === 'play';
    if (!wasPlaying) {
      this.depth++;
      history.pushState({ depth: this.depth }, '');
    }
    this.screen = { name: 'play', picture: pic, target };
    document.body.classList.add('is-playing');
    this.play = new PlayView(this, pic, save, image, isNew);
  }

  /** Persist a running puzzle (called by the game, debounced). */
  async persist(save: SaveData): Promise<void> {
    if (save.completed) {
      await deleteSave(save.key);
      this.saves = this.saves.filter((s) => s.key !== save.key);
      return;
    }
    await putSave(save);
    const i = this.saves.findIndex((s) => s.key === save.key);
    if (i >= 0) this.saves[i] = save;
    else this.saves.unshift(save);
  }

  async discardSave(key: string): Promise<void> {
    await deleteSave(key);
    this.saves = this.saves.filter((s) => s.key !== key);
  }

  bestFor(pic: PictureInfo, target: number, rotation: boolean): number | undefined {
    const { rows, cols } = chooseGrid(pic.width / pic.height, target);
    return this.bests[bestTimeKey(pic.ref, rows, cols, rotation)];
  }
}

export function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!c.getContext('webgl2');
  } catch {
    return false;
  }
}

export function showNoWebGL(root: HTMLElement): void {
  root.querySelector('.no-webgl')?.remove();
  root.appendChild(
    h(
      'div',
      { class: 'no-webgl', role: 'alert' },
      h(
        'div',
        { class: 'no-webgl-card' },
        h('h2', null, 'This device can’t show the puzzle table'),
        h(
          'p',
          null,
          'The game needs 3D graphics (WebGL 2), which this browser has turned off or doesn’t support. Try updating the browser, turning on hardware acceleration, or opening the game in Chrome, Safari, Edge or Firefox.',
        ),
      ),
    ),
  );
}
