import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { isEdgePiece } from '../core/cuts';
import type { Rect, Vec2 } from '../core/geom';
import type { PuzzleModel } from '../core/model';
import { mulberry32 } from '../core/prng';
import {
  angleDelta,
  clamp01,
  easeInOutCubic,
  easeOutBack,
  easeOutCubic,
  lerp,
  type Ease,
} from './anim';
import { buildPieceGeometry, geometryOptions, pieceThickness } from './pieceGeometry';
import { blobTexture, boardTexture, woodTexture } from './textures';

export interface SceneOptions {
  model: PuzzleModel;
  image: TexImageSource;
  reducedMotion: boolean;
  /** Called after the WebGL context was lost; the owner should rebuild the scene. */
  onContextLost?: () => void;
}

/** Per-piece animation: rigid motion from the displayed pose to the model's pose. */
interface Motion {
  pieces: number[];
  start: number;
  duration: number;
  ease: Ease;
  /** Anchor (centroid) before and after; per-piece offsets from the start anchor. */
  a0: Vec2;
  a1: Vec2;
  off: Float64Array;
  yaw0: Float64Array;
  dYaw: number;
  h0: Float64Array;
  h1: Float64Array;
  arc: number;
  tumble: number;
  done?: () => void;
}

interface Effect {
  pieces: number[];
  start: number;
  duration: number;
  delays?: Float64Array;
  fn: (t: number) => number;
}

interface Lift {
  pieces: number[];
  anchor: Vec2;
  amount: number;
  target: number;
  tiltX: number;
  tiltZ: number;
}

interface FloatTween {
  from: number;
  to: number;
  start: number;
  duration: number;
  set: (v: number) => void;
  done?: () => void;
}

const TILT = 0.2; // camera tilt from vertical (radians)
const FOV = 32;
const CARDBOARD = '#c8a47c';

const yawFor = (rot: number): number => -rot * (Math.PI / 2);

export class PlayScene {
  readonly canvas: HTMLCanvasElement;
  readonly thickness: number;
  readonly cell: number;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private mesh!: THREE.BatchedMesh;
  private texture: THREE.Texture;
  private disposables: { dispose(): void }[] = [];
  private instance!: Int32Array;
  private model: PuzzleModel;
  private reducedMotion: boolean;
  private keyLight!: THREE.DirectionalLight;
  private ghost!: THREE.Mesh;
  private ghostMat!: THREE.MeshBasicMaterial;
  private seamless!: THREE.Mesh;
  private seamlessMat!: THREE.MeshStandardMaterial;
  private blobs!: THREE.InstancedMesh;
  private blobMat!: THREE.MeshBasicMaterial;

  // Displayed pose per piece.
  private px: Float64Array;
  private pz: Float64Array;
  private py: Float64Array;
  private yaw: Float64Array;
  private extraY: Float64Array;
  private tumbleAngle: Float64Array;
  private tumbleAxis: Float64Array;
  private motions = new Map<number, Motion>(); // keyed by an id; pieces may belong to one motion
  private pieceMotion: Int32Array;
  private motionSeq = 0;
  private effects: Effect[] = [];
  private floats: FloatTween[] = [];
  private lifts: Lift[] = [];
  private levels = new Map<number, number>();

  // Camera state.
  private target = new THREE.Vector2();
  private dist = 20;
  private minDist = 2;
  private maxDist = 200;
  private camTween: {
    from: [number, number, number];
    to: [number, number, number];
    start: number;
    duration: number;
  } | null = null;
  private contentBounds: Rect = { minX: -10, minY: -10, maxX: 10, maxY: 10 };

  private frameRequested = false;
  private shadowDirty = true;
  private destroyed = false;
  private contextLost = false;
  private resizeObserver: ResizeObserver;
  private width = 1;
  private height = 1;
  /** Hook called every animation frame (used for edge panning while dragging). */
  onFrame: ((now: number) => boolean) | null = null;
  private onContextLost?: () => void;
  private tmpM = new THREE.Matrix4();
  private tmpM2 = new THREE.Matrix4();
  private tmpV = new THREE.Vector3();
  private raycaster = new THREE.Raycaster();
  private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private colorTmp = new THREE.Color();

  constructor(container: HTMLElement, opts: SceneOptions) {
    this.model = opts.model;
    this.reducedMotion = opts.reducedMotion;
    this.onContextLost = opts.onContextLost;
    const cut = opts.model.cut;
    this.cell = Math.min(cut.cellW, cut.cellH);
    const n = opts.model.pieceCount;
    const gOpts = geometryOptions(n, this.cell);
    this.thickness = pieceThickness(gOpts);

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'play-canvas';
    this.canvas.setAttribute('aria-label', 'Puzzle table');
    this.canvas.setAttribute('role', 'img');
    container.appendChild(this.canvas);
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.scene.background = new THREE.Color('#5a3d2b');

    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 2000);

    // Shared picture texture.
    this.texture = new THREE.Texture(opts.image as THREE.Texture['image']);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.flipY = false;
    this.texture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.texture.generateMipmaps = true;
    this.texture.minFilter = THREE.LinearMipmapLinearFilter;
    this.texture.needsUpdate = true;
    this.disposables.push(this.texture);

    this.buildLights();
    this.buildTable();
    this.buildPieces(gOpts);
    this.buildBlobs();

    this.px = new Float64Array(n);
    this.pz = new Float64Array(n);
    this.py = new Float64Array(n);
    this.yaw = new Float64Array(n);
    this.extraY = new Float64Array(n);
    this.tumbleAngle = new Float64Array(n);
    this.tumbleAxis = new Float64Array(n * 2);
    this.pieceMotion = new Int32Array(n).fill(-1);

    this.canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
    this.syncAll();
  }

  // ---------------------------------------------------------------- setup

  private buildLights(): void {
    const hemi = new THREE.HemisphereLight('#fff6ea', '#6b4a33', 1.35);
    this.scene.add(hemi);
    const key = new THREE.DirectionalLight('#fff3e0', 2.1);
    key.position.set(-6, 14, -4);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.01;
    key.shadow.radius = 3;
    this.scene.add(key);
    this.scene.add(key.target);
    this.keyLight = key;
  }

  private buildTable(): void {
    const cut = this.model.cut;
    const wood = woodTexture(this.renderer.capabilities.getMaxAnisotropy());
    const tile = Math.max(8, cut.width / 2);
    const size = 1200;
    wood.repeat.set(size / tile, size / tile);
    const tableMat = new THREE.MeshStandardMaterial({ map: wood, roughness: 0.78, metalness: 0 });
    const table = new THREE.Mesh(new THREE.PlaneGeometry(size, size), tableMat);
    table.rotation.x = -Math.PI / 2;
    // Keep clear gaps between the flat layers so they never z-fight when zoomed far out.
    table.position.y = -this.cell * 0.03;
    table.receiveShadow = true;
    this.scene.add(table);
    this.disposables.push(wood, tableMat, table.geometry);

    // Board mat where the finished picture goes.
    const pad = this.cell * 0.12;
    const bt = boardTexture(cut.width / cut.height);
    const boardMat = new THREE.MeshStandardMaterial({ map: bt, roughness: 0.95 });
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(cut.width + pad * 2, cut.height + pad * 2),
      boardMat,
    );
    board.rotation.x = -Math.PI / 2;
    board.position.set(0, 0, 0);
    board.receiveShadow = true;
    this.scene.add(board);
    this.disposables.push(bt, boardMat, board.geometry);

    // Faint picture on the board.
    this.ghostMat = new THREE.MeshBasicMaterial({
      map: this.texture,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    this.ghost = new THREE.Mesh(this.boardPlane(), this.ghostMat);
    this.ghost.position.y = this.cell * 0.008;
    this.ghost.visible = false;
    this.scene.add(this.ghost);
    this.disposables.push(this.ghostMat, this.ghost.geometry);

    // Seamless picture shown over the pieces when the puzzle is complete.
    this.seamlessMat = new THREE.MeshStandardMaterial({
      map: this.texture,
      transparent: true,
      opacity: 0,
      roughness: 0.5,
      depthWrite: false,
    });
    this.seamless = new THREE.Mesh(this.boardPlane(), this.seamlessMat);
    this.seamless.position.y = this.thickness + 0.002;
    this.seamless.visible = false;
    this.scene.add(this.seamless);
    this.disposables.push(this.seamlessMat, this.seamless.geometry);
  }

  /** A plane covering the board with the picture mapped flipY=false. */
  private boardPlane(): THREE.BufferGeometry {
    const cut = this.model.cut;
    const g = new THREE.PlaneGeometry(cut.width, cut.height);
    g.rotateX(-Math.PI / 2);
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, pos.getX(i) / cut.width + 0.5, pos.getZ(i) / cut.height + 0.5);
    }
    return g;
  }

  private buildPieces(gOpts: ReturnType<typeof geometryOptions>): void {
    const { model } = this;
    const geos: THREE.BufferGeometry[] = [];
    let verts = 0,
      idx = 0;
    for (const p of model.pieces) {
      const raw = buildPieceGeometry(p, model.cut, gOpts);
      const g = mergeVertices(raw, 1e-6);
      raw.dispose();
      geos.push(g);
      verts += g.getAttribute('position').count;
      idx += g.getIndex()!.count;
    }
    const mat = new THREE.MeshStandardMaterial({
      map: this.texture,
      roughness: 0.48,
      metalness: 0,
    });
    const cardboard = { value: new THREE.Color(CARDBOARD) };
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uCardboard = cardboard;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute float aTop;\nvarying float vTop;',
        )
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvTop = aTop;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying float vTop;\nuniform vec3 uCardboard;',
        )
        .replace(
          '#include <map_fragment>',
          `#ifdef USE_MAP
            vec4 sampledDiffuseColor = texture2D( map, vMapUv );
            diffuseColor *= mix( vec4( uCardboard, 1.0 ), sampledDiffuseColor, vTop );
          #endif`,
        );
    };
    mat.customProgramCacheKey = () => 'puzzle-piece';
    const mesh = new THREE.BatchedMesh(model.pieceCount, verts, idx, mat);
    mesh.sortObjects = false;
    mesh.perObjectFrustumCulled = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.instance = new Int32Array(model.pieceCount);
    const white = new THREE.Color(1, 1, 1);
    for (let i = 0; i < geos.length; i++) {
      const gid = mesh.addGeometry(geos[i]!);
      const inst = mesh.addInstance(gid);
      this.instance[i] = inst;
      mesh.setColorAt(inst, white);
      geos[i]!.dispose();
    }
    this.mesh = mesh;
    this.scene.add(mesh);
    this.disposables.push(mat, mesh);
  }

  private buildBlobs(): void {
    const tex = blobTexture();
    this.blobMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      opacity: 0,
    });
    const g = new THREE.PlaneGeometry(1, 1);
    g.rotateX(-Math.PI / 2);
    this.blobs = new THREE.InstancedMesh(g, this.blobMat, this.model.pieceCount);
    this.blobs.count = 0;
    this.blobs.frustumCulled = false;
    this.blobs.renderOrder = 1;
    this.scene.add(this.blobs);
    this.disposables.push(tex, this.blobMat, g, this.blobs);
  }

  // ---------------------------------------------------------------- poses

  /** Stack levels so overlapping loose groups sit on top of each other instead of intersecting. */
  private computeLevels(): void {
    const m = this.model;
    const order = m.zOrder();
    const shrink = this.cell * 0.22;
    const placedB: { b: Rect; lvl: number }[] = [];
    this.levels.clear();
    for (const id of order) {
      const g = m.group(id)!;
      if (g.placed) {
        this.levels.set(id, 0);
        continue;
      }
      const raw = m.groupBounds(id);
      const b = {
        minX: raw.minX + shrink,
        minY: raw.minY + shrink,
        maxX: raw.maxX - shrink,
        maxY: raw.maxY - shrink,
      };
      let lvl = 0;
      for (const o of placedB) {
        if (
          o.lvl + 1 > lvl &&
          b.minX < o.b.maxX &&
          b.maxX > o.b.minX &&
          b.minY < o.b.maxY &&
          b.maxY > o.b.minY
        ) {
          lvl = o.lvl + 1;
        }
      }
      this.levels.set(id, lvl);
      placedB.push({ b, lvl });
    }
  }

  private targetPose(pid: number): { x: number; z: number; yaw: number; h: number } {
    const g = this.model.groupOf(pid);
    const p = this.model.pieces[pid]!;
    const c = this.model.toWorld(g, p.cx, p.cy);
    const lvl = this.levels.get(g.id) ?? 0;
    return { x: c.x, z: c.y, yaw: yawFor(g.rot), h: lvl * this.thickness * 1.02 };
  }

  /** Snap every piece's display to the model instantly. */
  syncAll(): void {
    this.computeLevels();
    this.motions.clear();
    this.pieceMotion.fill(-1);
    for (let i = 0; i < this.model.pieceCount; i++) {
      const t = this.targetPose(i);
      this.px[i] = t.x;
      this.pz[i] = t.z;
      this.py[i] = t.h;
      this.yaw[i] = t.yaw;
      this.tumbleAngle[i] = 0;
    }
    this.shadowDirty = true;
    this.requestRender();
  }

  /** Immediately place a group's pieces at their model pose (used while dragging). */
  followGroup(groupId: number, height: number): void {
    const g = this.model.group(groupId);
    if (!g) return;
    for (const pid of g.pieces) {
      this.cancelMotion(pid);
      const t = this.targetPose(pid);
      this.px[pid] = t.x;
      this.pz[pid] = t.z;
      this.py[pid] = height;
      this.yaw[pid] = this.yaw[pid]! + angleDelta(this.yaw[pid]!, t.yaw);
    }
    this.requestRender();
  }

  private cancelMotion(pid: number): void {
    const mid = this.pieceMotion[pid]!;
    if (mid < 0) return;
    const m = this.motions.get(mid);
    this.pieceMotion[pid] = -1;
    if (m) {
      const i = m.pieces.indexOf(pid);
      if (i >= 0) m.pieces[i] = -1;
    }
  }

  /**
   * Animate pieces from where they are shown to where the model says they are. Pieces of
   * one call move as a rigid body unless `separate` is set.
   */
  animatePieces(
    pieces: number[],
    opts: {
      duration?: number;
      ease?: Ease;
      arc?: number;
      separate?: boolean;
      delay?: (pid: number, i: number) => number;
      tumble?: number;
      done?: () => void;
    } = {},
  ): void {
    this.computeLevels();
    const now = performance.now();
    const rm = this.reducedMotion;
    const dur = rm ? 0 : (opts.duration ?? 260);
    const bodies = opts.separate ? pieces.map((p) => [p]) : [pieces];
    let remaining = bodies.length;
    const finishOne = () => {
      remaining--;
      if (remaining === 0) opts.done?.();
    };
    bodies.forEach((body, bi) => {
      const live = body.filter((p) => p >= 0);
      if (!live.length) return finishOne();
      for (const p of live) this.cancelMotion(p);
      const targets = live.map((p) => this.targetPose(p));
      let a0x = 0,
        a0z = 0,
        a1x = 0,
        a1z = 0;
      live.forEach((p, i) => {
        a0x += this.px[p]!;
        a0z += this.pz[p]!;
        a1x += targets[i]!.x;
        a1z += targets[i]!.z;
      });
      const k = 1 / live.length;
      const a0 = { x: a0x * k, y: a0z * k },
        a1 = { x: a1x * k, y: a1z * k };
      const first = live[0]!;
      const dYaw = angleDelta(this.yaw[first]!, targets[0]!.yaw);
      const off = new Float64Array(live.length * 2);
      const yaw0 = new Float64Array(live.length);
      const h0 = new Float64Array(live.length);
      const h1 = new Float64Array(live.length);
      live.forEach((p, i) => {
        off[i * 2] = this.px[p]! - a0.x;
        off[i * 2 + 1] = this.pz[p]! - a0.y;
        yaw0[i] = this.yaw[p]!;
        h0[i] = this.py[p]!;
        h1[i] = targets[i]!.h;
      });
      const id = this.motionSeq++;
      const delay = rm ? 0 : (opts.delay?.(first, bi) ?? 0);
      const motion: Motion = {
        pieces: live,
        start: now + delay,
        duration: dur,
        ease: opts.ease ?? easeOutCubic,
        a0,
        a1,
        off,
        yaw0,
        dYaw,
        h0,
        h1,
        arc: rm ? 0 : (opts.arc ?? 0),
        tumble: rm ? 0 : (opts.tumble ?? 0),
        done: finishOne,
      };
      if (motion.tumble) {
        for (const p of live) {
          const a = Math.random() * Math.PI * 2;
          this.tumbleAxis[p * 2] = Math.cos(a);
          this.tumbleAxis[p * 2 + 1] = Math.sin(a);
        }
      }
      this.motions.set(id, motion);
      for (const p of live) this.pieceMotion[p] = id;
    });
    this.requestRender();
  }

  get reducedMotionOn(): boolean {
    return this.reducedMotion;
  }

  /**
   * Animate a group's pieces to the model pose. Pieces that were shown as separate rigid
   * bodies (e.g. two groups that just merged) each move rigidly on their own.
   */
  animateGroupToModel(groupId: number, opts: Parameters<PlayScene['animatePieces']>[1] = {}): void {
    const g = this.model.group(groupId);
    if (!g) return;
    const key = (ox: number, oz: number, yaw: number) => {
      const tau = Math.PI * 2;
      const y = ((yaw % tau) + tau) % tau;
      return `${ox.toFixed(3)}|${oz.toFixed(3)}|${(Math.abs(y - tau) < 1e-3 ? 0 : y).toFixed(3)}`;
    };
    const targetKey = key(g.x, g.y, yawFor(g.rot));
    const clusters = new Map<string, number[]>();
    for (const pid of g.pieces) {
      const p = this.model.pieces[pid]!;
      const th = this.yaw[pid]!;
      const ox = this.px[pid]! - (p.cx * Math.cos(th) + p.cy * Math.sin(th));
      const oz = this.pz[pid]! - (-p.cx * Math.sin(th) + p.cy * Math.cos(th));
      const k = this.pieceMotion[pid]! >= 0 ? `m${this.pieceMotion[pid]}` : key(ox, oz, th);
      const list = clusters.get(k) ?? [];
      list.push(pid);
      clusters.set(k, list);
    }
    const bodies = [...clusters.entries()].filter(([k]) => k !== targetKey).map(([, v]) => v);
    if (!bodies.length) {
      opts.done?.();
      return;
    }
    let left = bodies.length;
    const done = opts.done;
    for (const b of bodies) {
      this.animatePieces(b, {
        ...opts,
        done: () => {
          if (--left === 0) done?.();
        },
      });
    }
  }

  /** Animate any resting piece whose stack height changed (e.g. the piece below moved away). */
  settleHeights(exclude: Set<number> = new Set()): void {
    this.computeLevels();
    const byGroup = new Map<number, number[]>();
    for (let i = 0; i < this.model.pieceCount; i++) {
      if (exclude.has(i) || this.pieceMotion[i]! >= 0) continue;
      const t = this.targetPose(i);
      if (Math.abs(t.h - this.py[i]!) > 1e-6) {
        const gid = this.model.groupOf(i).id;
        const list = byGroup.get(gid) ?? [];
        list.push(i);
        byGroup.set(gid, list);
      }
    }
    for (const list of byGroup.values()) this.animatePieces(list, { duration: 200 });
  }

  /** Quick pop: pieces hop up and settle with a little bounce. */
  pop(pieces: number[], height = this.cell * 0.12): void {
    if (this.reducedMotion) return;
    this.effects.push({
      pieces: [...pieces],
      start: performance.now(),
      duration: 320,
      fn: (t) => height * Math.sin(Math.PI * t) * (1 - t * 0.4) * (t < 1 ? 1 : 0),
    });
    this.requestRender();
  }

  /** A wave rippling out from the centre of the board. */
  wave(): Promise<void> {
    if (this.reducedMotion) return Promise.resolve();
    const m = this.model;
    const delays = new Float64Array(m.pieceCount);
    let maxD = 0;
    m.pieces.forEach((_, i) => {
      const c = m.pieceCenter(i);
      const d = Math.hypot(c.x, c.y);
      delays[i] = d;
      maxD = Math.max(maxD, d);
    });
    const spread = 700;
    for (let i = 0; i < delays.length; i++) delays[i] = (delays[i]! / (maxD || 1)) * spread;
    const amp = this.cell * 0.35;
    this.effects.push({
      pieces: m.pieces.map((p) => p.id),
      start: performance.now(),
      duration: 450,
      delays,
      fn: (t) => (t > 0 && t < 1 ? amp * Math.sin(Math.PI * t) : 0),
    });
    this.requestRender();
    return new Promise((r) => setTimeout(r, spread + 480));
  }

  // ---------------------------------------------------------------- lift

  /** Pick a group up off the table. Returns a handle for updates. */
  lift(pieces: number[], anchor: Vec2): Lift {
    const l: Lift = {
      pieces: [...pieces],
      anchor: { ...anchor },
      amount: this.reducedMotion ? 1 : 0,
      target: 1,
      tiltX: 0,
      tiltZ: 0,
    };
    this.lifts.push(l);
    this.shadowDirty = true;
    this.requestRender();
    return l;
  }

  updateLift(l: Lift, anchor: Vec2, vx: number, vz: number): void {
    l.anchor.x = anchor.x;
    l.anchor.y = anchor.y;
    if (!this.reducedMotion) {
      const k = 0.02;
      l.tiltX = Math.max(-0.14, Math.min(0.14, l.tiltX * 0.6 + vz * k));
      l.tiltZ = Math.max(-0.14, Math.min(0.14, l.tiltZ * 0.6 - vx * k));
    }
    this.requestRender();
  }

  /** Set a lift down; it eases back to the table. */
  release(l: Lift): void {
    l.target = 0;
    if (this.reducedMotion) l.amount = 0;
    this.requestRender();
  }

  get liftHeight(): number {
    return this.cell * 0.45;
  }

  // ---------------------------------------------------------------- drop outline

  private dropMark: THREE.Group | null = null;
  private dropFillMat: THREE.MeshBasicMaterial | null = null;
  private dropLineMat: THREE.MeshBasicMaterial | null = null;

  /**
   * Build the outline shown on the table under a held group: a soft fill plus a ribbon along
   * every piece edge, in puzzle space so it can be placed with the group's own transform.
   */
  beginDropMark(pieces: number[]): void {
    this.endDropMark();
    if (!this.dropFillMat) {
      const common = {
        transparent: true,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
      } as const;
      this.dropFillMat = new THREE.MeshBasicMaterial({ ...common, color: 0xffffff, opacity: 0.2 });
      this.dropLineMat = new THREE.MeshBasicMaterial({ ...common, color: 0xffffff, opacity: 0.9 });
      this.disposables.push(this.dropFillMat, this.dropLineMat);
    }
    const shapes: THREE.Shape[] = [];
    const ribbon: number[] = [];
    const half = this.cell * 0.018;
    for (const id of pieces) {
      const p = this.model.pieces[id]!;
      const poly = p.poly;
      const n = poly.length / 2;
      const pts: THREE.Vector2[] = [];
      for (let k = 0; k < n; k++)
        pts.push(new THREE.Vector2(p.cx + poly[k * 2]!, p.cy + poly[k * 2 + 1]!));
      shapes.push(new THREE.Shape(pts));
      for (let k = 0; k < n; k++) {
        const a = pts[k]!,
          b = pts[(k + 1) % n]!;
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        if (len < 1e-9) continue;
        // Extend each segment a little so neighbouring quads overlap at the corners.
        const ux = (b.x - a.x) / len,
          uy = (b.y - a.y) / len;
        const ax = a.x - ux * half,
          ay = a.y - uy * half,
          bx = b.x + ux * half,
          by = b.y + uy * half;
        const nx = -uy * half,
          ny = ux * half;
        ribbon.push(ax + nx, 0, ay + ny, ax - nx, 0, ay - ny, bx + nx, 0, by + ny);
        ribbon.push(bx + nx, 0, by + ny, ax - nx, 0, ay - ny, bx - nx, 0, by - ny);
      }
    }
    const fillGeo = new THREE.ShapeGeometry(shapes, 1);
    fillGeo.rotateX(Math.PI / 2); // (x, y) in puzzle space -> (x, 0, y) on the table
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(ribbon, 3));
    const fill = new THREE.Mesh(fillGeo, this.dropFillMat);
    const line = new THREE.Mesh(lineGeo, this.dropLineMat!);
    fill.renderOrder = 20;
    line.renderOrder = 21;
    fill.frustumCulled = line.frustumCulled = false;
    const g = new THREE.Group();
    g.add(fill, line);
    g.visible = false;
    this.dropMark = g;
    this.scene.add(g);
  }

  /** Place the outline at a group pose; `snap` turns it golden, `null` pose hides it. */
  setDropMark(pose: { x: number; y: number; rot: number } | null, snap = false): void {
    const g = this.dropMark;
    if (!g) return;
    const visible = pose !== null;
    if (pose) {
      g.position.set(pose.x, this.thickness * 1.02, pose.y);
      g.rotation.y = yawFor(pose.rot);
      const color = snap ? 0xffd34d : 0xffffff;
      this.dropFillMat!.color.setHex(color);
      this.dropFillMat!.opacity = snap ? 0.34 : 0.2;
      this.dropLineMat!.color.setHex(color);
    }
    if (visible || g.visible) {
      g.visible = visible;
      this.requestRender();
    }
  }

  endDropMark(): void {
    const g = this.dropMark;
    if (!g) return;
    this.dropMark = null;
    this.scene.remove(g);
    for (const c of g.children) (c as THREE.Mesh).geometry.dispose();
    this.requestRender();
  }

  // ---------------------------------------------------------------- helpers

  setGhost(on: boolean): void {
    this.ghost.visible = on;
    this.requestRender();
  }

  /** Dim every piece except the border ones (or restore). */
  setEdgesOnly(on: boolean): void {
    const m = this.model;
    for (const p of m.pieces) {
      const dim = on && !isEdgePiece(p, m.rows, m.cols);
      this.colorTmp.setScalar(dim ? 0.32 : 1);
      this.mesh.setColorAt(this.instance[p.id]!, this.colorTmp);
    }
    this.requestRender();
  }

  /** Fade the seamless picture over the pieces (win). */
  showSeamless(on: boolean, duration = 900): Promise<void> {
    this.seamless.visible = true;
    return this.tweenFloat(this.seamlessMat.opacity, on ? 1 : 0, duration, (v) => {
      this.seamlessMat.opacity = v;
      this.seamless.visible = v > 0.001;
    });
  }

  tweenFloat(from: number, to: number, duration: number, set: (v: number) => void): Promise<void> {
    return new Promise((resolve) => {
      if (duration <= 0) {
        set(to);
        this.requestRender();
        resolve();
        return;
      }
      this.floats.push({ from, to, start: performance.now(), duration, set, done: resolve });
      this.requestRender();
    });
  }

  setReducedMotion(on: boolean): void {
    this.reducedMotion = on;
  }

  // ---------------------------------------------------------------- camera

  private resize(): void {
    const el = this.canvas.parentElement!;
    const w = Math.max(1, el.clientWidth),
      h = Math.max(1, el.clientHeight);
    if (w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.updateCamera();
    this.requestRender();
  }

  get viewAspect(): number {
    return this.width / this.height;
  }

  private updateCamera(): void {
    const d = this.dist;
    this.camera.position.set(this.target.x, d * Math.cos(TILT), this.target.y + d * Math.sin(TILT));
    this.camera.lookAt(this.target.x, 0, this.target.y);
    // Depth precision follows the zoom: near plane scales with distance.
    const near = Math.max(0.05, d * 0.25);
    if (Math.abs(this.camera.near - near) > 1e-6) {
      this.camera.near = near;
      this.camera.far = d * 6 + 50;
      this.camera.updateProjectionMatrix();
    }
    this.camera.updateMatrixWorld();
  }

  /** World point (x, z as Vec2 x/y) on a horizontal plane under a client-space point. */
  screenToWorld(clientX: number, clientY: number, planeY = this.thickness): Vec2 | null {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - r.left) / r.width) * 2 - 1,
      -((clientY - r.top) / r.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    this.plane.constant = -planeY;
    const hit = this.raycaster.ray.intersectPlane(this.plane, this.tmpV);
    return hit ? { x: hit.x, y: hit.z } : null;
  }

  /** Client-space point of a world point (on the table). */
  worldToScreen(x: number, z: number, y = this.thickness): { x: number; y: number } {
    const v = this.tmpV.set(x, y, z).project(this.camera);
    const r = this.canvas.getBoundingClientRect();
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
  }

  /** Keep a world point under a screen point (direct-manipulation pan). */
  panTo(world: Vec2, clientX: number, clientY: number): void {
    this.camTween = null;
    const now = this.screenToWorld(clientX, clientY, 0);
    if (!now) return;
    this.target.x += world.x - now.x;
    this.target.y += world.y - now.y;
    this.clampTarget();
    this.updateCamera();
    this.requestRender();
  }

  panByPixels(dx: number, dy: number): void {
    const a = this.screenToWorld(this.width / 2, this.height / 2, 0);
    const b = this.screenToWorld(this.width / 2 + dx, this.height / 2 + dy, 0);
    if (!a || !b) return;
    this.target.x -= b.x - a.x;
    this.target.y -= b.y - a.y;
    this.clampTarget();
    this.updateCamera();
    this.requestRender();
  }

  /** Zoom by a factor (<1 zooms in) keeping the point under (clientX, clientY) fixed. */
  zoomAt(factor: number, clientX: number, clientY: number): void {
    this.camTween = null;
    const before = this.screenToWorld(clientX, clientY, 0);
    this.dist = Math.min(this.maxDist, Math.max(this.minDist, this.dist * factor));
    this.updateCamera();
    const after = this.screenToWorld(clientX, clientY, 0);
    if (before && after) {
      this.target.x += before.x - after.x;
      this.target.y += before.y - after.y;
    }
    this.clampTarget();
    this.updateCamera();
    this.requestRender();
  }

  get zoomDistance(): number {
    return this.dist;
  }

  private clampTarget(): void {
    const b = this.contentBounds;
    const m = this.cell * 3;
    this.target.x = Math.min(b.maxX + m, Math.max(b.minX - m, this.target.x));
    this.target.y = Math.min(b.maxY + m, Math.max(b.minY - m, this.target.y));
  }

  /** Bounds of the board and every piece. */
  computeContentBounds(): Rect {
    const m = this.model;
    const b: Rect = {
      minX: m.board.x,
      minY: m.board.y,
      maxX: m.board.x + m.cut.width,
      maxY: m.board.y + m.cut.height,
    };
    for (const id of m.zOrder()) {
      const g = m.groupBounds(id);
      b.minX = Math.min(b.minX, g.minX);
      b.minY = Math.min(b.minY, g.minY);
      b.maxX = Math.max(b.maxX, g.maxX);
      b.maxY = Math.max(b.maxY, g.maxY);
    }
    this.contentBounds = b;
    this.updateShadowCamera(b);
    return b;
  }

  private updateShadowCamera(b: Rect): void {
    const cx = (b.minX + b.maxX) / 2,
      cz = (b.minY + b.maxY) / 2;
    const r = Math.max(b.maxX - b.minX, b.maxY - b.minY) / 2 + this.cell * 2;
    const key = this.keyLight;
    key.target.position.set(cx, 0, cz);
    key.position.set(cx - r * 0.45, r * 1.6 + 6, cz - r * 0.3);
    const cam = key.shadow.camera;
    cam.left = -r;
    cam.right = r;
    cam.top = r;
    cam.bottom = -r;
    cam.near = 0.5;
    cam.far = r * 4 + 20;
    cam.updateProjectionMatrix();
    key.target.updateMatrixWorld();
    key.updateMatrixWorld();
    this.minDist = this.cell * 2.2;
    this.maxDist = r * 6 + 20;
    this.shadowDirty = true;
  }

  /** Frame the board and all pieces. `insets` are screen pixels covered by UI. */
  fit(
    animated = true,
    insets = { top: 0, bottom: 0, left: 0, right: 0 },
    focusBoard = false,
  ): void {
    const b = focusBoard
      ? {
          minX: this.model.board.x,
          minY: this.model.board.y,
          maxX: this.model.board.x + this.model.cut.width,
          maxY: this.model.board.y + this.model.cut.height,
        }
      : this.computeContentBounds();
    if (focusBoard) this.computeContentBounds();
    const pad = this.cell * 0.4;
    const w = b.maxX - b.minX + pad * 2,
      h = b.maxY - b.minY + pad * 2;
    const availW = Math.max(50, this.width - insets.left - insets.right);
    const availH = Math.max(50, this.height - insets.top - insets.bottom);
    const t = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    // Visible half-height at distance d is d*t (vertical); scale for the usable area.
    const dh = (h / 2 / t) * (this.height / availH);
    const dw = (w / 2 / (t * this.camera.aspect)) * (this.width / availW);
    const d = Math.min(this.maxDist, Math.max(this.minDist, Math.max(dh, dw) * 1.04));
    // Shift so the content centre lands in the centre of the usable area.
    const cx = (b.minX + b.maxX) / 2,
      cz = (b.minY + b.maxY) / 2;
    const worldPerPx = (2 * d * t) / this.height;
    const tx = cx - ((insets.left - insets.right) / 2) * worldPerPx;
    const tz = cz - ((insets.top - insets.bottom) / 2) * worldPerPx - d * Math.sin(TILT) * 0.04;
    if (!animated || this.reducedMotion) {
      this.target.set(tx, tz);
      this.dist = d;
      this.camTween = null;
      this.updateCamera();
    } else {
      this.camTween = {
        from: [this.target.x, this.target.y, this.dist],
        to: [tx, tz, d],
        start: performance.now(),
        duration: 380,
      };
    }
    this.requestRender();
  }

  // ---------------------------------------------------------------- frame loop

  requestRender(): void {
    if (this.frameRequested || this.destroyed || this.contextLost) return;
    this.frameRequested = true;
    requestAnimationFrame(this.frame);
  }

  private frame = (now: number): void => {
    this.frameRequested = false;
    if (this.destroyed || this.contextLost) return;
    let active = false;

    if (this.onFrame && this.onFrame(now)) active = true;

    if (this.camTween) {
      const c = this.camTween;
      const t = clamp01((now - c.start) / c.duration);
      const e = easeInOutCubic(t);
      this.target.set(lerp(c.from[0], c.to[0], e), lerp(c.from[1], c.to[1], e));
      this.dist = lerp(c.from[2], c.to[2], e);
      this.updateCamera();
      if (t >= 1) this.camTween = null;
      else active = true;
    }

    // Piece motions.
    let restingMoved = false;
    for (const [id, m] of this.motions) {
      const raw = (now - m.start) / Math.max(1, m.duration);
      if (raw < 0) {
        active = true;
        continue;
      }
      const t = clamp01(raw);
      const e = m.ease(t);
      const ax = lerp(m.a0.x, m.a1.x, e),
        az = lerp(m.a0.y, m.a1.y, e);
      const dy = m.dYaw * e;
      const cos = Math.cos(dy),
        sin = Math.sin(dy);
      const arc = m.arc * Math.sin(Math.PI * t);
      m.pieces.forEach((p, i) => {
        if (p < 0) return;
        const ox = m.off[i * 2]!,
          oz = m.off[i * 2 + 1]!;
        this.px[p] = ax + ox * cos + oz * sin;
        this.pz[p] = az - ox * sin + oz * cos;
        this.yaw[p] = m.yaw0[i]! + dy;
        this.py[p] = lerp(m.h0[i]!, m.h1[i]!, e) + arc;
        this.tumbleAngle[p] = m.tumble * Math.sin(Math.PI * t);
      });
      restingMoved = true;
      if (t >= 1) {
        for (const p of m.pieces)
          if (p >= 0 && this.pieceMotion[p] === id) this.pieceMotion[p] = -1;
        this.motions.delete(id);
        m.done?.();
      } else active = true;
    }

    // Effects (pop, wave).
    if (this.effects.length) {
      this.extraY.fill(0);
      this.effects = this.effects.filter((fx) => {
        let alive = false;
        fx.pieces.forEach((p, i) => {
          const delay = fx.delays ? fx.delays[i]! : 0;
          const t = (now - fx.start - delay) / fx.duration;
          if (t < 1) alive = true;
          if (t > 0 && t < 1) this.extraY[p] = this.extraY[p]! + fx.fn(t);
        });
        return alive;
      });
      active = true;
      restingMoved = true;
    } else if (this.extraY.some((v) => v !== 0)) {
      this.extraY.fill(0);
      restingMoved = true;
    }

    // Float tweens.
    if (this.floats.length) {
      this.floats = this.floats.filter((f) => {
        const t = clamp01((now - f.start) / f.duration);
        f.set(lerp(f.from, f.to, easeInOutCubic(t)));
        if (t >= 1) {
          f.done?.();
          return false;
        }
        return true;
      });
      active = true;
    }

    // Lifts.
    const lh = this.liftHeight;
    for (const l of this.lifts) {
      const speed = 1 / 0.16; // full lift in ~160 ms
      const dt = 1 / 60;
      if (l.amount < l.target) l.amount = Math.min(l.target, l.amount + speed * dt);
      else if (l.amount > l.target) l.amount = Math.max(l.target, l.amount - speed * dt);
      if (l.amount !== l.target) active = true;
      // Ease the drag tilt back to rest.
      l.tiltX *= 0.85;
      l.tiltZ *= 0.85;
      if (Math.abs(l.tiltX) + Math.abs(l.tiltZ) > 0.002) active = true;
    }
    const before = this.lifts.length;
    this.lifts = this.lifts.filter((l) => !(l.target === 0 && l.amount <= 0));
    if (this.lifts.length !== before) this.shadowDirty = true;

    if (restingMoved) this.shadowDirty = true;

    this.writeMatrices(lh);
    this.draw();
    if (active) this.requestRender();
  };

  private writeMatrices(lh: number): void {
    const m = this.tmpM,
      t = this.tmpM2;
    const liftOf = new Map<number, Lift>();
    for (const l of this.lifts) for (const p of l.pieces) liftOf.set(p, l);
    const blobs = this.blobs;
    let blobCount = 0;
    let blobAmount = 0;
    const q = new THREE.Quaternion();
    const axis = new THREE.Vector3();
    for (let i = 0; i < this.model.pieceCount; i++) {
      const x = this.px[i]!,
        y = this.py[i]! + this.extraY[i]!,
        z = this.pz[i]!;
      m.makeRotationY(this.yaw[i]!);
      m.setPosition(x, y, z);
      const tumble = this.tumbleAngle[i]!;
      if (tumble) {
        axis.set(this.tumbleAxis[i * 2]!, 0, this.tumbleAxis[i * 2 + 1]!);
        q.setFromAxisAngle(axis, tumble);
        t.makeRotationFromQuaternion(q);
        // rotate about the piece centre
        m.setPosition(0, 0, 0);
        m.premultiply(t);
        m.setPosition(x, y, z);
      }
      const l = liftOf.get(i);
      if (l && l.amount > 0) {
        const e = easeOutBack(l.amount);
        const ax = l.anchor.x,
          az = l.anchor.y;
        // T(anchor + lift) * Rtilt * T(-anchor)
        t.makeTranslation(-ax, 0, -az);
        m.premultiply(t);
        const base = 0.05 * l.amount;
        t.makeRotationX(l.tiltX + base);
        m.premultiply(t);
        t.makeRotationZ(l.tiltZ);
        m.premultiply(t);
        t.makeTranslation(ax, lh * e, az);
        m.premultiply(t);
        if (blobCount < this.model.pieceCount) {
          const h = lh * l.amount;
          const s = this.cell * (1.15 + l.amount * 0.45);
          t.makeScale(s, 1, s);
          t.setPosition(x + h * 0.32, this.cell * 0.012, z + h * 0.22);
          blobs.setMatrixAt(blobCount++, t);
          blobAmount = Math.max(blobAmount, l.amount);
        }
      }
      this.mesh.setMatrixAt(this.instance[i]!, m);
    }
    blobs.count = blobCount;
    blobs.instanceMatrix.needsUpdate = true;
    this.blobMat.opacity = 0.55 * blobAmount;
  }

  private draw(): void {
    const r = this.renderer;
    if (this.shadowDirty) {
      this.shadowDirty = false;
      if (this.lifts.length) {
        // Resting pieces cast real shadows; lifted ones use soft blobs instead. Render the
        // shadow map once without the lifted pieces, then draw the frame normally.
        const hidden: number[] = [];
        for (const l of this.lifts) for (const p of l.pieces) hidden.push(p);
        for (const p of hidden) this.mesh.setVisibleAt(this.instance[p]!, false);
        r.shadowMap.needsUpdate = true;
        r.render(this.scene, this.camera);
        for (const p of hidden) this.mesh.setVisibleAt(this.instance[p]!, true);
      } else {
        r.shadowMap.needsUpdate = true;
      }
    }
    r.render(this.scene, this.camera);
  }

  /** True while anything is animating. */
  get busy(): boolean {
    return this.motions.size > 0 || this.effects.length > 0 || this.floats.length > 0;
  }

  // ---------------------------------------------------------------- lifecycle

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.onContextLost?.();
  };

  /** Convenience for tests and the first-play hint. */
  pieceScreenPosition(pid: number): { x: number; y: number } {
    return this.worldToScreen(this.px[pid]!, this.pz[pid]!);
  }

  /** Deterministic jitter helper for the scatter animation. */
  static scatterDelays(n: number, seed: number, spread: number): Float64Array {
    const r = mulberry32(seed);
    const d = new Float64Array(n);
    for (let i = 0; i < n; i++) d[i] = r() * spread;
    return d;
  }

  dispose(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.resizeObserver.disconnect();
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh && o.geometry) o.geometry.dispose();
    });
    for (const d of this.disposables) d.dispose();
    this.renderer.renderLists.dispose();
    this.renderer.dispose();
    this.canvas.remove();
  }
}

export type { Lift };
