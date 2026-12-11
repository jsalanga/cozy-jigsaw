import type { Vec2 } from '../core/geom';
import { PuzzleModel, type SnapResult } from '../core/model';
import { deriveSeed, mulberry32 } from '../core/prng';
import { SAVE_VERSION, type Helpers, type SaveData } from '../core/save';
import { scatterPieces, tidy } from '../core/scatter';
import { buzz, sfx } from '../audio/sfx';
import { easeOutBack, easeOutCubic } from '../scene/anim';
import { PlayScene, type Lift } from '../scene/PlayScene';

export interface Insets {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface GameCallbacks {
  onProgress?: (progress: number) => void;
  onWin?: (elapsedMs: number) => void;
  /** Persist a snapshot (debounced by the game). */
  onSave?: (save: SaveData) => void;
  /** First real interaction (used to dismiss hints). */
  onInteract?: () => void;
  onContextLost?: () => void;
  getInsets?: () => Insets;
}

export interface GameOptions {
  save: SaveData;
  image: TexImageSource;
  isNew: boolean;
  reducedMotion: boolean;
  callbacks: GameCallbacks;
}

interface PointerInfo {
  id: number;
  x: number;
  y: number;
  sx: number;
  sy: number;
  t: number;
  button: number;
  type: string;
}

type Mode =
  | { kind: 'none' }
  | {
      kind: 'drag';
      pointer: number;
      group: number;
      pieces: number[];
      grabOffset: Vec2;
      lift: Lift;
      lastWorld: Vec2;
      lastT: number;
      moved: boolean;
      piece: number;
    }
  | { kind: 'pan'; pointer: number; anchor: Vec2; moved: boolean; piece: number; button: number }
  | { kind: 'pinch'; a: number; b: number; anchor: Vec2; dist: number };

const TAP_SLOP = 9;
const TAP_TIME = 350;
const EDGE = 36;

export class Game {
  readonly model: PuzzleModel;
  readonly scene: PlayScene;
  private save: SaveData;
  private cb: GameCallbacks;
  private pointers = new Map<number, PointerInfo>();
  private mode: Mode = { kind: 'none' };
  private hover: { x: number; y: number } | null = null;
  private interactive = false;
  private won = false;
  private paused = false;
  private elapsedBase: number;
  private runningSince: number | null = null;
  private saveTimer: ReturnType<typeof setTimeout> | undefined;
  private helpers: Helpers;
  private rng: () => number;
  private disposed = false;
  private lastEdgeFrame = 0;

  constructor(container: HTMLElement, opts: GameOptions) {
    const s = opts.save;
    this.save = s;
    this.cb = opts.callbacks;
    this.helpers = { ...s.helpers };
    this.elapsedBase = s.elapsedMs;
    this.rng = mulberry32(deriveSeed(s.seed, Date.now() & 0xffff));
    this.model = new PuzzleModel({
      rows: s.rows,
      cols: s.cols,
      seed: s.seed,
      width: s.width,
      height: s.height,
    });
    if (!opts.isNew) this.model.setGroups(s.groups);
    this.scene = new PlayScene(container, {
      model: this.model,
      image: opts.image,
      reducedMotion: opts.reducedMotion,
      onContextLost: () => this.cb.onContextLost?.(),
    });
    this.scene.setGhost(this.helpers.ghost);
    this.scene.setEdgesOnly(this.helpers.edgesOnly);
    this.scene.onFrame = this.edgePan;
    this.attachInput();
    if (opts.isNew) {
      this.scene.fit(false, this.insets(), true);
      this.introScatter();
    } else {
      this.scene.computeContentBounds();
      this.scene.fit(false, this.insets());
      this.interactive = true;
      if (this.model.isComplete()) {
        this.won = true;
      }
    }
  }

  private insets(): Insets {
    return this.cb.getInsets?.() ?? { top: 0, bottom: 0, left: 0, right: 0 };
  }

  // ------------------------------------------------------------ intro

  private introScatter(): void {
    // Show the finished picture, then tumble the pieces out around it.
    const ids = this.model.pieces.map((p) => p.id);
    const states = scatterPieces(this.model, ids, {
      viewAspect: this.scene.viewAspect,
      rng: this.rng,
      randomRotation: this.save.rotation,
      jitter: 0.18,
    });
    const delayMs = this.scene.reducedMotionOn ? 0 : 750;
    setTimeout(() => {
      if (this.disposed) return;
      this.model.setGroups(states);
      this.scene.computeContentBounds();
      this.scene.fit(true, this.insets());
      const n = ids.length;
      const spread = Math.min(900, 250 + n * 3);
      const delays = PlayScene.scatterDelays(n, this.save.seed, spread);
      this.scene.animatePieces(ids, {
        separate: true,
        duration: 650,
        arc: this.scene.cell * 1.6,
        tumble: 1.2,
        ease: easeOutCubic,
        delay: (pid) => delays[pid]!,
        done: () => {
          this.interactive = true;
          this.startClock();
          this.scheduleSave(0);
        },
      });
    }, delayMs);
  }

  // ------------------------------------------------------------ clock

  private startClock(): void {
    if (this.runningSince === null && !this.paused && !this.won && this.interactive) {
      this.runningSince = performance.now();
    }
  }

  private stopClock(): void {
    if (this.runningSince !== null) {
      this.elapsedBase += performance.now() - this.runningSince;
      this.runningSince = null;
    }
  }

  get elapsedMs(): number {
    return (
      this.elapsedBase + (this.runningSince !== null ? performance.now() - this.runningSince : 0)
    );
  }

  get isWon(): boolean {
    return this.won;
  }

  get isReady(): boolean {
    return this.interactive;
  }

  pause(): void {
    this.paused = true;
    this.cancelInteraction();
    this.stopClock();
    this.flushSave();
  }

  resume(): void {
    this.paused = false;
    this.startClock();
  }

  // ------------------------------------------------------------ helpers

  getHelpers(): Helpers {
    return { ...this.helpers };
  }

  setHelper(name: keyof Helpers, on: boolean): void {
    this.helpers[name] = on;
    if (name === 'ghost') this.scene.setGhost(on);
    if (name === 'edgesOnly') this.scene.setEdgesOnly(on);
    this.scheduleSave();
  }

  tidyUp(): void {
    if (!this.interactive || this.won) return;
    this.cancelInteraction();
    this.model.setGroups(tidy(this.model, this.scene.viewAspect, this.rng));
    this.scene.computeContentBounds();
    this.scene.animatePieces(
      this.model.pieces.map((p) => p.id),
      { separate: true, duration: 420, ease: easeOutCubic, arc: this.scene.cell * 0.3 },
    );
    this.scene.fit(true, this.insets());
    sfx.play('drop');
    this.scheduleSave();
  }

  fit(): void {
    this.scene.fit(true, this.insets());
  }

  setReducedMotion(on: boolean): void {
    this.scene.setReducedMotion(on);
  }

  // ------------------------------------------------------------ input

  private attachInput(): void {
    const c = this.scene.canvas;
    c.addEventListener('pointerdown', this.onDown);
    c.addEventListener('pointermove', this.onMove);
    c.addEventListener('pointerup', this.onUp);
    c.addEventListener('pointercancel', this.onCancel);
    c.addEventListener('lostpointercapture', this.onLostCapture);
    c.addEventListener('wheel', this.onWheel, { passive: false });
    c.addEventListener('contextmenu', this.preventDefault);
    c.addEventListener('pointerleave', this.onLeave);
    window.addEventListener('keydown', this.onKey);
  }

  private detachInput(): void {
    const c = this.scene.canvas;
    c.removeEventListener('pointerdown', this.onDown);
    c.removeEventListener('pointermove', this.onMove);
    c.removeEventListener('pointerup', this.onUp);
    c.removeEventListener('pointercancel', this.onCancel);
    c.removeEventListener('lostpointercapture', this.onLostCapture);
    c.removeEventListener('wheel', this.onWheel);
    c.removeEventListener('contextmenu', this.preventDefault);
    c.removeEventListener('pointerleave', this.onLeave);
    window.removeEventListener('keydown', this.onKey);
  }

  private preventDefault = (e: Event): void => e.preventDefault();

  private onDown = (e: PointerEvent): void => {
    e.preventDefault();
    sfx.unlock();
    if (this.paused) return;
    try {
      this.scene.canvas.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    const p: PointerInfo = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      sx: e.clientX,
      sy: e.clientY,
      t: performance.now(),
      button: e.button,
      type: e.pointerType,
    };
    this.pointers.set(e.pointerId, p);
    this.cb.onInteract?.();

    if (this.pointers.size >= 2) {
      // Second finger: switch to pinch/pan (set any held piece down where it is).
      this.endDrag(false);
      const [a, b] = [...this.pointers.values()];
      const mid = { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 };
      const anchor = this.scene.screenToWorld(mid.x, mid.y, 0);
      if (anchor)
        this.mode = {
          kind: 'pinch',
          a: a!.id,
          b: b!.id,
          anchor,
          dist: Math.hypot(a!.x - b!.x, a!.y - b!.y),
        };
      return;
    }

    const world = this.scene.screenToWorld(e.clientX, e.clientY);
    const piece = world && this.interactive && !this.won ? this.model.pick(world.x, world.y) : -1;
    if (e.button === 1 || e.button === 2) {
      const anchor = this.scene.screenToWorld(e.clientX, e.clientY, 0);
      if (anchor)
        this.mode = {
          kind: 'pan',
          pointer: e.pointerId,
          anchor,
          moved: false,
          piece,
          button: e.button,
        };
      return;
    }
    if (piece >= 0 && world) {
      this.startDrag(e.pointerId, piece, world);
    } else {
      const anchor = this.scene.screenToWorld(e.clientX, e.clientY, 0);
      if (anchor)
        this.mode = {
          kind: 'pan',
          pointer: e.pointerId,
          anchor,
          moved: false,
          piece: -1,
          button: e.button,
        };
    }
  };

  private startDrag(pointer: number, piece: number, world: Vec2): void {
    const g = this.model.groupOf(piece);
    this.model.bringToFront(g.id);
    const lift = this.scene.lift(g.pieces, world);
    this.mode = {
      kind: 'drag',
      pointer,
      group: g.id,
      pieces: [...g.pieces],
      grabOffset: { x: g.x - world.x, y: g.y - world.y },
      lift,
      lastWorld: world,
      lastT: performance.now(),
      moved: false,
      piece,
    };
    this.scene.followGroup(g.id, 0);
    this.scene.beginDropMark(g.pieces);
    sfx.play('pick');
  }

  private onMove = (e: PointerEvent): void => {
    const p = this.pointers.get(e.pointerId);
    if (e.pointerType === 'mouse') this.hover = { x: e.clientX, y: e.clientY };
    if (!p) return;
    p.x = e.clientX;
    p.y = e.clientY;
    const m = this.mode;
    if (m.kind === 'drag' && m.pointer === e.pointerId) {
      if (Math.hypot(p.x - p.sx, p.y - p.sy) > TAP_SLOP) m.moved = true;
      this.dragTo(p.x, p.y);
    } else if (m.kind === 'pan' && m.pointer === e.pointerId) {
      if (Math.hypot(p.x - p.sx, p.y - p.sy) > TAP_SLOP) m.moved = true;
      if (m.moved) this.scene.panTo(m.anchor, p.x, p.y);
    } else if (m.kind === 'pinch') {
      const a = this.pointers.get(m.a),
        b = this.pointers.get(m.b);
      if (!a || !b) return;
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (m.dist > 0 && d > 0) this.scene.zoomAt(m.dist / d, mid.x, mid.y);
      m.dist = d;
      this.scene.panTo(m.anchor, mid.x, mid.y);
    }
  };

  private dragTo(x: number, y: number): void {
    const m = this.mode;
    if (m.kind !== 'drag') return;
    const w = this.scene.screenToWorld(x, y);
    if (!w) return;
    this.model.moveGroup(m.group, w.x + m.grabOffset.x, w.y + m.grabOffset.y);
    const now = performance.now();
    const dt = Math.max(8, now - m.lastT);
    const vx = (((w.x - m.lastWorld.x) / dt) * 16) / this.scene.cell;
    const vz = (((w.y - m.lastWorld.y) / dt) * 16) / this.scene.cell;
    m.lastWorld = w;
    m.lastT = now;
    this.scene.followGroup(m.group, 0);
    this.scene.updateLift(m.lift, w, vx * 4, vz * 4);
    this.updateDropMark(m.group, m.moved);
  }

  /** Show where the held group would land: over the board, or wherever it would snap. */
  private updateDropMark(group: number, moved: boolean): void {
    if (!moved) return this.scene.setDropMark(null);
    const at = this.model.previewDrop(group);
    const b = this.model.groupBounds(group);
    const bx = this.model.board.x,
      by = this.model.board.y;
    const overBoard =
      b.maxX > bx &&
      b.minX < bx + this.model.cut.width &&
      b.maxY > by &&
      b.minY < by + this.model.cut.height;
    this.scene.setDropMark(at.snap || overBoard ? at : null, at.snap !== null);
  }

  /** While dragging near the screen edge, gently pan the table. */
  private edgePan = (now: number): boolean => {
    const m = this.mode;
    if (m.kind !== 'drag' || !m.moved) {
      this.lastEdgeFrame = 0;
      return false;
    }
    const p = this.pointers.get(m.pointer);
    if (!p) return false;
    const r = this.scene.canvas.getBoundingClientRect();
    const dt = this.lastEdgeFrame ? Math.min(50, now - this.lastEdgeFrame) : 16;
    this.lastEdgeFrame = now;
    let dx = 0,
      dy = 0;
    const s = (d: number) => (1 - d / EDGE) * 0.55 * dt; // px per frame
    if (p.x - r.left < EDGE) dx = s(p.x - r.left);
    else if (r.right - p.x < EDGE) dx = -s(r.right - p.x);
    if (p.y - r.top < EDGE) dy = s(p.y - r.top);
    else if (r.bottom - p.y < EDGE) dy = -s(r.bottom - p.y);
    if (!dx && !dy) return true; // keep frames flowing while dragging (cheap) so edge pan can start
    this.scene.panByPixels(dx, dy);
    this.dragTo(p.x, p.y);
    return true;
  };

  private onUp = (e: PointerEvent): void => {
    const p = this.pointers.get(e.pointerId);
    this.pointers.delete(e.pointerId);
    const m = this.mode;
    if (!p) return;
    const quick =
      performance.now() - p.t < TAP_TIME &&
      Math.hypot(e.clientX - p.sx, e.clientY - p.sy) <= TAP_SLOP;
    if (m.kind === 'drag' && m.pointer === e.pointerId) {
      if (quick && this.save.rotation) {
        this.endDrag(false);
        this.rotateGroupOf(m.piece);
      } else {
        this.endDrag(true);
      }
    } else if (m.kind === 'pan' && m.pointer === e.pointerId) {
      if (!m.moved && m.button === 2 && m.piece >= 0 && this.save.rotation)
        this.rotateGroupOf(m.piece);
      this.mode = { kind: 'none' };
    } else if (m.kind === 'pinch') {
      // Continue panning with the remaining finger.
      const rest = [...this.pointers.values()][0];
      if (rest) {
        const anchor = this.scene.screenToWorld(rest.x, rest.y, 0);
        if (anchor) {
          rest.sx = rest.x;
          rest.sy = rest.y;
          this.mode = { kind: 'pan', pointer: rest.id, anchor, moved: true, piece: -1, button: 0 };
          return;
        }
      }
      this.mode = { kind: 'none' };
    }
  };

  private onCancel = (e: PointerEvent): void => {
    this.pointers.delete(e.pointerId);
    const m = this.mode;
    if (m.kind === 'drag' && m.pointer === e.pointerId) this.endDrag(true);
    else if ((m.kind === 'pan' && m.pointer === e.pointerId) || m.kind === 'pinch')
      this.mode = { kind: 'none' };
  };

  private onLostCapture = (e: PointerEvent): void => {
    if (this.pointers.has(e.pointerId)) this.onCancel(e);
  };

  private onLeave = (): void => {
    this.hover = null;
  };

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    const scale = e.deltaMode === 1 ? 0.05 : e.deltaMode === 2 ? 1 : 0.0018;
    const f = Math.exp(Math.max(-0.5, Math.min(0.5, e.deltaY * scale)));
    if (e.shiftKey) this.scene.panByPixels(-e.deltaX - e.deltaY, 0);
    else this.scene.zoomAt(f, e.clientX, e.clientY);
  };

  private onKey = (e: KeyboardEvent): void => {
    if (this.paused || e.altKey || e.ctrlKey || e.metaKey) return;
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
    const pan: Record<string, [number, number]> = {
      ArrowLeft: [60, 0],
      ArrowRight: [-60, 0],
      ArrowUp: [0, 60],
      ArrowDown: [0, -60],
    };
    if (pan[e.key]) {
      e.preventDefault();
      this.scene.panByPixels(...pan[e.key]!);
      return;
    }
    if (e.key === '+' || e.key === '=' || e.key === '-' || e.key === '_') {
      e.preventDefault();
      const r = this.scene.canvas.getBoundingClientRect();
      this.scene.zoomAt(
        e.key === '-' || e.key === '_' ? 1.2 : 1 / 1.2,
        r.left + r.width / 2,
        r.top + r.height / 2,
      );
      return;
    }
    if (e.key === 'f' || e.key === 'F') {
      this.fit();
      return;
    }
    if ((e.key === 'r' || e.key === 'R') && this.save.rotation) {
      const m = this.mode;
      let piece = -1;
      if (m.kind === 'drag') piece = m.piece;
      else if (this.hover) {
        const w = this.scene.screenToWorld(this.hover.x, this.hover.y);
        if (w) piece = this.model.pick(w.x, w.y);
      }
      if (piece >= 0) {
        e.preventDefault();
        if (m.kind === 'drag') this.rotateWhileDragging(piece, e.shiftKey ? -1 : 1);
        else this.rotateGroupOf(piece, e.shiftKey ? -1 : 1);
      }
    }
  };

  private rotateWhileDragging(_piece: number, dir: 1 | -1): void {
    const m = this.mode;
    if (m.kind !== 'drag') return;
    const g = this.model.group(m.group);
    if (!g) return;
    // Rotate about the grab point so the piece stays under the pointer.
    const w = m.lastWorld;
    this.model.rotateGroup(g.id, w.x, w.y, dir);
    m.grabOffset = { x: g.x - w.x, y: g.y - w.y };
    this.scene.animateGroupToModel(g.id, { duration: 180, ease: easeOutCubic });
    sfx.play('rotate');
  }

  private cancelInteraction(): void {
    this.endDrag(true);
    this.pointers.clear();
    this.mode = { kind: 'none' };
  }

  // ------------------------------------------------------------ actions

  private endDrag(drop: boolean): void {
    const m = this.mode;
    if (m.kind !== 'drag') return;
    this.mode = { kind: 'none' };
    this.scene.endDropMark();
    this.scene.release(m.lift);
    if (!this.model.group(m.group)) return;
    const res = drop ? this.model.drop(m.group) : null;
    if (res) this.afterSnap(res, m.pieces);
    else {
      this.scene.settleHeights();
    }
    if (drop && !res?.merged.length && !res?.placed) sfx.play('drop');
    this.scheduleSave();
  }

  private rotateGroupOf(piece: number, dir: 1 | -1 = 1): void {
    if (!this.interactive || this.won) return;
    const g = this.model.groupOf(piece);
    if (g.placed) return;
    const c = this.model.groupCenter(g.id);
    this.model.rotateGroup(g.id, c.x, c.y, dir);
    this.scene.animateGroupToModel(g.id, {
      duration: 200,
      ease: easeOutCubic,
      done: () => {
        if (this.disposed || !this.model.group(g.id)) return;
        const res = this.model.drop(g.id);
        if (res.moved) this.afterSnap(res, g.pieces);
      },
    });
    sfx.play('rotate');
    buzz(6);
    this.scheduleSave();
  }

  private afterSnap(res: SnapResult, moving: number[]): void {
    const g = this.model.group(res.group)!;
    const joined = res.merged.length > 0 || res.placed;
    if (res.moved) this.scene.animateGroupToModel(res.group, { duration: 170, ease: easeOutBack });
    this.scene.settleHeights(new Set(g.pieces));
    if (joined) {
      this.scene.pop(g.pieces.length > 60 ? moving : g.pieces);
      sfx.play(res.placed ? 'place' : 'snap');
      buzz(res.placed ? [10, 30, 14] : 14);
      this.cb.onProgress?.(this.model.progress());
    }
    if (res.completed) this.win();
  }

  // ------------------------------------------------------------ win

  private async win(): Promise<void> {
    if (this.won) return;
    this.won = true;
    this.stopClock();
    this.cancelInteraction();
    this.flushSave();
    const id = this.model.settleOnBoard();
    if (id !== undefined) {
      this.scene.computeContentBounds();
      await new Promise<void>((resolve) =>
        this.scene.animatePieces(this.model.group(id)!.pieces, {
          duration: 600,
          ease: easeOutCubic,
          done: resolve,
        }),
      );
    }
    this.scheduleSave(0);
    this.scene.setGhost(false);
    this.scene.setEdgesOnly(false);
    this.scene.fit(true, this.insets(), true);
    await this.scene.wave();
    await this.scene.showSeamless(true, 800);
    sfx.play('win');
    buzz([20, 60, 20, 60, 40]);
    this.cb.onWin?.(this.elapsedMs);
  }

  // ------------------------------------------------------------ saving

  snapshot(): SaveData {
    return {
      ...this.save,
      v: SAVE_VERSION,
      groups: this.model.getGroups(),
      elapsedMs: Math.round(this.elapsedMs),
      helpers: { ...this.helpers },
      progress: this.model.progress(),
      completed: this.won || this.model.isComplete(),
      updatedAt: Date.now(),
    };
  }

  scheduleSave(delay = 300): void {
    if (!this.interactive && !this.won) return;
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.flushSave(), delay);
  }

  flushSave(): void {
    clearTimeout(this.saveTimer);
    this.saveTimer = undefined;
    if (this.disposed || (!this.interactive && !this.won)) return;
    this.cb.onSave?.(this.snapshot());
  }

  dispose(): void {
    if (this.disposed) return;
    this.flushSave();
    this.disposed = true;
    this.detachInput();
    this.scene.dispose();
  }
}
