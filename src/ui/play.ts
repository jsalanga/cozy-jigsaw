import type { App, PictureInfo } from '../app';
import { DIFFICULTIES } from '../core/difficulty';
import { bestTimeKey, type Helpers, type SaveData } from '../core/save';
import { Game, type Insets } from '../game/Game';
import { sfx } from '../audio/sfx';
import { markCompleted, recordTime } from '../storage/records';
import { stashSave } from '../storage/saves';
import { getFlag, isReducedMotion, isTimerVisible, setFlag } from '../storage/settings';
import { confetti } from './confetti';
import { formatTime, h, svg } from './dom';
import { icons } from './icons';
import { confirmDialog, iconButton, modal, setPressed, toast, type ModalHandle } from './widgets';

/** The in-game screen: canvas, HUD, menus and the win sequence. */
export class PlayView {
  private app: App;
  private pic: PictureInfo;
  private save: SaveData;
  private image: TexImageSource;
  private game: Game | null = null;
  readonly el: HTMLElement;
  private stage: HTMLElement;
  private hud: HTMLElement;
  private timerEl: HTMLElement;
  private progressEl: HTMLElement;
  private tray: HTMLElement;
  private toolsBtn: HTMLButtonElement;
  private peek: HTMLElement;
  private soundBtn: HTMLButtonElement;
  private helperBtns: Partial<Record<keyof Helpers, HTMLButtonElement>> = {};
  private menu: ModalHandle | null = null;
  private winEl: HTMLElement | null = null;
  private tick: ReturnType<typeof setInterval>;
  private wakeLock: WakeLockSentinel | null = null;
  private stopConfetti: (() => void) | null = null;
  private hintEl: HTMLElement | null = null;
  private disposed = false;

  constructor(app: App, pic: PictureInfo, save: SaveData, image: TexImageSource, isNew: boolean) {
    this.app = app;
    this.pic = pic;
    this.save = save;
    this.image = image;

    this.stage = h('div', { class: 'play-stage' });
    this.timerEl = h('span', { class: 'hud-timer', 'aria-label': 'Time' }, '0:00');
    this.progressEl = h('span', { class: 'hud-progress' });
    this.toolsBtn = iconButton('tools', 'Helpers', () => this.toggleTray(), {
      class: 'hud-btn',
      pressed: false,
    });
    this.toolsBtn.setAttribute('aria-expanded', 'false');
    this.soundBtn = iconButton(
      app.settings.sound ? 'sound' : 'mute',
      'Sound',
      () => this.toggleSound(),
      {
        class: 'tray-btn',
        showLabel: true,
        pressed: app.settings.sound,
      },
    );
    this.hud = h(
      'header',
      { class: 'hud' },
      iconButton('pause', 'Pause menu', () => this.openMenu(), { class: 'hud-btn' }),
      h('div', { class: 'hud-status' }, this.timerEl, this.progressEl),
      h('div', { class: 'hud-spacer' }),
      iconButton('fit', 'Fit to screen', () => this.game?.fit(), { class: 'hud-btn' }),
      this.toolsBtn,
    );
    const helper = (name: keyof Helpers, icon: 'eye' | 'ghost' | 'edges', label: string) => {
      const b = iconButton(icon, label, () => this.toggleHelper(name), {
        class: 'tray-btn',
        showLabel: true,
        pressed: save.helpers[name],
      });
      this.helperBtns[name] = b;
      return b;
    };
    this.tray = h(
      'div',
      { class: 'tray', id: 'helpers-tray', hidden: true, role: 'group', 'aria-label': 'Helpers' },
      helper('preview', 'eye', 'Picture'),
      helper('ghost', 'ghost', 'Ghost'),
      helper('edgesOnly', 'edges', 'Edges'),
      iconButton('tidy', 'Tidy', () => this.game?.tidyUp(), { class: 'tray-btn', showLabel: true }),
      this.soundBtn,
    );
    this.toolsBtn.setAttribute('aria-controls', 'helpers-tray');
    this.peek = h(
      'button',
      {
        type: 'button',
        class: 'peek',
        hidden: !save.helpers.preview,
        'aria-label': 'Finished picture. Tap to make bigger.',
        on: { click: () => this.peek.classList.toggle('is-big') },
      },
      h('img', { src: pic.thumb, alt: '' }),
    );
    this.el = h('div', { class: 'play' }, this.stage, this.hud, this.tray, this.peek);
    app.root.appendChild(this.el);

    this.startGame(save, isNew);
    this.updateProgress();
    this.applySettings();
    this.tick = setInterval(() => this.updateTimer(), 500);
    document.addEventListener('visibilitychange', this.onVisibility);
    window.addEventListener('pagehide', this.onPageHide);
    void this.requestWakeLock();
    if (isNew) void this.maybeHint();
  }

  private startGame(save: SaveData, isNew: boolean): void {
    this.game = new Game(this.stage, {
      save,
      image: this.image,
      isNew,
      reducedMotion: isReducedMotion(this.app.settings),
      callbacks: {
        getInsets: () => this.insets(),
        onSave: (s) => {
          this.save = s;
          void this.app.persist(s);
        },
        onProgress: () => this.updateProgress(),
        onWin: (ms) => void this.onWin(ms),
        onInteract: () => {
          this.dismissHint();
          if (!this.tray.hidden && matchMedia('(max-width: 600px)').matches) this.toggleTray(false);
        },
        onContextLost: () => this.recoverContext(),
      },
    });
  }

  /** WebGL context lost: rebuild the table from the current state. */
  private recoverContext(): void {
    const g = this.game;
    if (!g) return;
    const snap = g.snapshot();
    g.dispose();
    this.game = null;
    setTimeout(() => {
      if (this.disposed) return;
      try {
        this.startGame(snap, false);
        toast('The table was reset by the browser. Your puzzle is safe!');
      } catch {
        toast('The puzzle table stopped working. Go back and open it again.', { duration: 0 });
      }
    }, 300);
  }

  private insets(): Insets {
    const r = this.hud.getBoundingClientRect();
    const base = { top: r.bottom + 6, bottom: 12, left: 8, right: 8 };
    if (this.game?.isWon) {
      // Leave room for the win card (right side on wide screens, bottom on narrow ones).
      if (window.innerWidth >= 700) base.right += 420;
      else base.bottom += Math.min(360, window.innerHeight * 0.5);
    }
    return base;
  }

  applySettings(): void {
    const s = this.app.settings;
    this.timerEl.hidden = !isTimerVisible(s, this.save.target);
    this.game?.setReducedMotion(isReducedMotion(s));
    setPressed(this.soundBtn, s.sound);
    this.soundBtn.replaceChildren(
      svg(icons[s.sound ? 'sound' : 'mute']),
      h('span', { class: 'icon-btn-label' }, 'Sound'),
    );
  }

  private toggleTray(force?: boolean): void {
    const open = force ?? this.tray.hidden !== false;
    this.tray.hidden = !open;
    setPressed(this.toolsBtn, open);
    this.toolsBtn.setAttribute('aria-expanded', String(open));
  }

  private toggleSound(): void {
    void this.app.updateSettings({ sound: !this.app.settings.sound });
    sfx.unlock();
    sfx.play('tap');
  }

  private toggleHelper(name: keyof Helpers): void {
    if (!this.game) return;
    const on = !this.game.getHelpers()[name];
    this.game.setHelper(name, on);
    setPressed(this.helperBtns[name]!, on);
    if (name === 'preview') this.peek.hidden = !on;
    sfx.play('tap');
  }

  private updateTimer(): void {
    if (!this.game || this.timerEl.hidden) return;
    this.timerEl.textContent = formatTime(this.game.elapsedMs);
  }

  private updateProgress(): void {
    const p = this.game ? this.game.model.progress() : this.save.progress;
    this.progressEl.replaceChildren(svg(icons.piece, 'icon icon-sm'), `${Math.round(p * 100)}%`);
    this.progressEl.setAttribute('aria-label', `${Math.round(p * 100)} percent done`);
  }

  // ---------------------------------------------------------------- lifecycle hooks

  private onVisibility = (): void => {
    if (document.hidden) {
      this.stash();
      this.game?.pause();
      sfx.suspend();
      void this.releaseWakeLock();
    } else {
      sfx.resume();
      if (!this.menu && !this.winEl) this.game?.resume();
      void this.requestWakeLock();
    }
  };

  private onPageHide = (): void => {
    this.stash();
    this.game?.flushSave();
  };

  /** Synchronous safety copy of the current state (see stashSave). */
  private stash(): void {
    const g = this.game;
    if (g && g.isReady && !g.isWon) stashSave(g.snapshot());
  }

  private async requestWakeLock(): Promise<void> {
    if (this.disposed || document.hidden || this.menu || this.wakeLock) return;
    try {
      const wl = await navigator.wakeLock?.request('screen');
      if (!wl) return;
      if (this.disposed) {
        void wl.release();
        return;
      }
      this.wakeLock = wl;
      wl.addEventListener('release', () => {
        if (this.wakeLock === wl) this.wakeLock = null;
      });
    } catch {
      /* not allowed or not supported */
    }
  }

  private async releaseWakeLock(): Promise<void> {
    const wl = this.wakeLock;
    this.wakeLock = null;
    try {
      await wl?.release();
    } catch {
      /* ignore */
    }
  }

  // ---------------------------------------------------------------- menus

  private openMenu(): void {
    if (this.menu || !this.game) return;
    this.game.pause();
    void this.releaseWakeLock();
    const close = () => this.menu?.close();
    const content = h(
      'div',
      { class: 'menu' },
      h('h2', null, 'Paused'),
      h('img', { class: 'menu-img', src: this.pic.thumb, alt: this.pic.title }),
      h(
        'button',
        { type: 'button', class: 'btn btn-primary btn-big', autofocus: true, on: { click: close } },
        svg(icons.play),
        'Keep playing',
      ),
      h(
        'button',
        {
          type: 'button',
          class: 'btn btn-big',
          on: {
            click: () => {
              this.menu?.close();
              this.app.goHome();
            },
          },
        },
        svg(icons.home),
        'Pick another picture',
      ),
      h(
        'div',
        { class: 'menu-row' },
        h(
          'button',
          { type: 'button', class: 'btn', on: { click: () => this.app.openSettings() } },
          svg(icons.gear),
          'Settings',
        ),
        h(
          'button',
          { type: 'button', class: 'btn btn-quiet', on: { click: () => void this.restart() } },
          svg(icons.restart),
          'Start over',
        ),
      ),
    );
    this.menu = modal(content, {
      label: 'Pause menu',
      onClose: () => {
        this.menu = null;
        if (!this.disposed && !this.winEl) {
          this.game?.resume();
          void this.requestWakeLock();
        }
      },
    });
  }

  private async restart(): Promise<void> {
    const ok = await confirmDialog({
      title: 'Start this puzzle over?',
      message: 'The pieces will be mixed up again.',
      confirm: 'Start over',
      icon: 'restart',
    });
    if (!ok) return;
    this.menu?.close();
    await this.app.discardSave(this.save.key);
    this.game?.dispose();
    this.game = null;
    void this.app.startPuzzle(this.pic, this.save.target, {
      rotation: this.save.rotation,
      fresh: true,
    });
  }

  // ---------------------------------------------------------------- hint

  private async maybeHint(): Promise<void> {
    if (await getFlag('hintSeen')) return;
    // Wait for the pieces to scatter.
    const start = performance.now();
    while (!this.game?.isReady && performance.now() - start < 6000)
      await new Promise((r) => setTimeout(r, 150));
    if (this.disposed || !this.game?.isReady) return;
    const g = this.game;
    // Choose an edge piece and show a hand dragging it to its place.
    const m = g.model;
    const pid = m.pieces.find((p) => p.row === 0 && p.col === 0)?.id ?? 0;
    const from = g.scene.pieceScreenPosition(pid);
    const c = m.pieces[pid]!;
    const to = g.scene.worldToScreen(m.board.x + c.cx, m.board.y + c.cy);
    const r = this.el.getBoundingClientRect();
    const hand = h('div', { class: 'hint-hand' }, svg(icons.hand, 'hand'));
    hand.style.setProperty('--fx', `${from.x - r.left}px`);
    hand.style.setProperty('--fy', `${from.y - r.top}px`);
    hand.style.setProperty('--tx', `${to.x - r.left}px`);
    hand.style.setProperty('--ty', `${to.y - r.top}px`);
    this.hintEl = h(
      'div',
      { class: 'hint', 'aria-hidden': 'true' },
      hand,
      h(
        'button',
        {
          type: 'button',
          class: 'hint-skip icon-btn',
          'aria-label': 'Skip hint',
          on: { click: () => this.dismissHint() },
        },
        svg(icons.close),
      ),
    );
    this.hintEl.querySelector('button')!.removeAttribute('aria-hidden');
    this.el.appendChild(this.hintEl);
    setTimeout(() => this.dismissHint(), 7000);
  }

  private dismissHint(): void {
    if (!this.hintEl) return;
    const el = this.hintEl;
    this.hintEl = null;
    el.classList.add('is-leaving');
    setTimeout(() => el.remove(), 300);
    void setFlag('hintSeen');
  }

  // ---------------------------------------------------------------- win

  private async onWin(ms: number): Promise<void> {
    const s = this.save;
    const pic = this.pic;
    this.dismissHint();
    void this.releaseWakeLock();
    this.updateProgress();
    const rec = await recordTime(bestTimeKey(s.image, s.rows, s.cols, s.rotation), ms);
    await markCompleted(pic.key);
    await this.app.discardSave(s.key);
    this.app.bests[bestTimeKey(s.image, s.rows, s.cols, s.rotation)] = rec.best;
    this.app.completed.add(pic.key);
    if (this.disposed) return;
    if (!isReducedMotion(this.app.settings)) this.stopConfetti = confetti(this.el);
    const idx = DIFFICULTIES.findIndex((d) => d.target === s.target);
    const harder = DIFFICULTIES[idx + 1];
    const card = h(
      'div',
      { class: 'win-card', role: 'dialog', 'aria-modal': 'false', 'aria-label': 'Puzzle finished' },
      h(
        'div',
        { class: 'win-stars', 'aria-hidden': 'true' },
        svg(icons.star),
        svg(icons.star),
        svg(icons.star),
      ),
      h('h2', null, 'You did it!'),
      h(
        'p',
        { class: 'win-time' },
        svg(icons.trophy, 'icon icon-sm'),
        formatTime(ms),
        rec.isNew && rec.previous !== undefined
          ? h('span', { class: 'win-new' }, 'New best!')
          : null,
        !rec.isNew ? h('span', { class: 'win-best' }, `Best ${formatTime(rec.best)}`) : null,
      ),
      h(
        'div',
        { class: 'win-actions' },
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-primary btn-big',
            autofocus: true,
            on: {
              click: () =>
                void this.app.startPuzzle(pic, s.target, { rotation: s.rotation, fresh: true }),
            },
          },
          svg(icons.restart),
          'Play again',
        ),
        harder
          ? h(
              'button',
              {
                type: 'button',
                class: 'btn btn-big',
                on: {
                  click: () =>
                    void this.app.startPuzzle(pic, harder.target, { rotation: s.rotation }),
                },
              },
              svg(icons.harder),
              'Harder',
            )
          : null,
        h(
          'button',
          { type: 'button', class: 'btn btn-big', on: { click: () => this.app.goHome() } },
          svg(icons.image),
          'Pick another picture',
        ),
      ),
    );
    this.winEl = h('div', { class: 'win' }, card);
    this.el.appendChild(this.winEl);
    card.querySelector<HTMLElement>('[autofocus]')?.focus();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    clearInterval(this.tick);
    document.removeEventListener('visibilitychange', this.onVisibility);
    window.removeEventListener('pagehide', this.onPageHide);
    this.menu?.close();
    this.stopConfetti?.();
    void this.releaseWakeLock();
    this.game?.dispose();
    this.game = null;
    if ('close' in this.image && typeof this.image.close === 'function') this.image.close();
    this.el.remove();
  }

  /** For automated checks. */
  get currentGame(): Game | null {
    return this.game;
  }
}
