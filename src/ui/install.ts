import type { App } from '../app';
import { canPromptInstall, isStandalone, onInstallPromptChange, promptInstall } from '../pwa';
import { getFlag, setFlag } from '../storage/settings';
import { h, svg } from './dom';
import { icons } from './icons';
import { modal } from './widgets';

type Platform =
  'chromium' | 'ios-safari' | 'ios-other' | 'ios-inapp' | 'android-firefox' | 'mac-safari' | 'none';

export function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  const iOS = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (iOS) {
    if (/FBAN|FBAV|Instagram|Line\/|Twitter|GSA\/|Snapchat|TikTok|LinkedInApp|Pinterest/i.test(ua))
      return 'ios-inapp';
    if (/CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(ua)) return 'ios-other';
    return 'ios-safari';
  }
  if (/Android/.test(ua) && /Firefox/.test(ua)) return 'android-firefox';
  if (canPromptInstall()) return 'chromium';
  if (/Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Edg|Firefox/.test(ua))
    return 'mac-safari';
  if (/Chrome|Chromium|Edg/.test(ua)) return 'chromium';
  return 'none';
}

function step(n: number, ...content: (Node | string)[]): HTMLElement {
  return h(
    'li',
    { class: 'step' },
    h('span', { class: 'step-n', 'aria-hidden': 'true' }, String(n)),
    h('span', { class: 'step-text' }, ...content),
  );
}
const glyph = (name: 'share' | 'addSquare') =>
  h('span', { class: 'glyph' }, svg(icons[name], 'icon'));

function body(p: Platform, onInstalled: () => void): HTMLElement | null {
  switch (p) {
    case 'chromium':
      if (!canPromptInstall()) return null;
      return h(
        'div',
        null,
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-primary btn-big',
            on: {
              click: async () => {
                if (await promptInstall()) onInstalled();
              },
            },
          },
          svg(icons.download),
          'Install',
        ),
      );
    case 'ios-safari':
    case 'ios-other':
      return h(
        'ol',
        { class: 'steps' },
        step(
          1,
          'Tap ',
          glyph('share'),
          p === 'ios-safari' ? ' Share' : ' Share (in the address bar or menu)',
        ),
        step(2, 'Choose ', glyph('addSquare'), ' “Add to Home Screen”'),
      );
    case 'ios-inapp':
      return h(
        'ol',
        { class: 'steps' },
        step(1, 'Open this page in Safari'),
        step(
          2,
          'Tap ',
          glyph('share'),
          ' Share, then ',
          glyph('addSquare'),
          ' “Add to Home Screen”',
        ),
      );
    case 'android-firefox':
      return h(
        'ol',
        { class: 'steps' },
        step(1, 'Open the menu ⋮'),
        step(2, 'Tap “Install” or “Add to Home screen”'),
      );
    case 'mac-safari':
      return h(
        'ol',
        { class: 'steps' },
        step(1, 'Open the File menu (or tap ', glyph('share'), ' Share)'),
        step(2, 'Choose “Add to Dock”'),
      );
    default:
      return null;
  }
}

let open: { close: () => void } | null = null;

/** The install sheet. From settings it always opens (with a fallback message). */
export function showInstallSheet(fromSettings: boolean): boolean {
  if (open) return true;
  if (isStandalone()) {
    if (fromSettings) {
      open = modal(
        h(
          'div',
          { class: 'install' },
          h('h2', null, 'Already installed'),
          h('p', null, 'You’re playing the installed app. It works offline.'),
        ),
        {
          label: 'Install',
          sheet: true,
          onClose: () => (open = null),
        },
      );
    }
    return fromSettings;
  }
  const p = detectPlatform();
  const done = () => {
    void setFlag('installDismissed');
    open?.close();
  };
  const b = body(p, done);
  if (!b && !fromSettings) return false;
  const content = h(
    'div',
    { class: 'install' },
    h('img', {
      src: `${import.meta.env.BASE_URL}icons/icon-192.png`,
      alt: '',
      class: 'install-icon',
      width: '72',
      height: '72',
    }),
    h('h2', null, 'Put the puzzles on your home screen'),
    h('p', null, 'Install the game to play full screen, even without internet.'),
    b ??
      h(
        'p',
        { class: 'muted' },
        'This browser can’t install apps. You can keep playing right here, or open the page in Chrome, Edge or Safari to install it.',
      ),
    h(
      'button',
      { type: 'button', class: 'btn btn-quiet', on: { click: () => done() } },
      fromSettings ? 'Close' : 'Not now',
    ),
  );
  // Non-blocking: a bottom sheet with no backdrop, so a first-time player can still tap a picture.
  const sheet = h(
    'aside',
    { class: 'install-sheet', role: 'dialog', 'aria-label': 'Install the game' },
    h(
      'button',
      {
        type: 'button',
        class: 'icon-btn sheet-x',
        'aria-label': 'Close',
        on: { click: () => done() },
      },
      svg(icons.close),
    ),
    content,
  );
  document.body.appendChild(sheet);
  const unsub = onInstallPromptChange(() => {
    if (!canPromptInstall() && p === 'chromium') done();
  });
  const onKey = (e: KeyboardEvent) => e.key === 'Escape' && done();
  document.addEventListener('keydown', onKey);
  open = {
    close: () => {
      unsub();
      document.removeEventListener('keydown', onKey);
      sheet.classList.add('is-leaving');
      setTimeout(() => sheet.remove(), 200);
      open = null;
    },
  };
  if (fromSettings) sheet.querySelector<HTMLElement>('button.btn')?.focus();
  return true;
}

/** First visit in a browser tab: show the install sheet once, unless dismissed before. */
export async function maybeShowInstallSheet(_app: App): Promise<void> {
  if (isStandalone() || (await getFlag('installDismissed'))) return;
  // Give Chromium a moment to fire beforeinstallprompt.
  await new Promise((r) => setTimeout(r, canPromptInstall() ? 400 : 1800));
  if (document.body.classList.contains('is-playing')) return;
  showInstallSheet(false);
}
