import type { App } from '../app';
import { kvTable, picturesTable, savesTable } from '../storage/db';
import { h, svg } from './dom';
import { icons } from './icons';
import { showInstallSheet } from './install';
import { confirmDialog, modal, segmentedRow, switchRow, toast } from './widgets';
import { CATALOG_CACHE } from '../pwa';

export function openSettings(app: App): void {
  const s = app.settings;
  const credits = app.catalog.images.filter((i) => i.credit);
  const content = h(
    'div',
    { class: 'settings' },
    h('h2', null, svg(icons.gear), 'Settings'),
    h(
      'div',
      { class: 'rows' },
      switchRow('Sound', 'sound', s.sound, (v) => void app.updateSettings({ sound: v })),
      'vibrate' in navigator
        ? switchRow('Vibration', 'piece', s.haptics, (v) => void app.updateSettings({ haptics: v }))
        : null,
      segmentedRow(
        'Less motion',
        'rotate',
        s.reducedMotion,
        [
          { value: 'auto', label: 'Auto' },
          { value: 'on', label: 'On' },
          { value: 'off', label: 'Off' },
        ],
        (v) => void app.updateSettings({ reducedMotion: v }),
      ),
      segmentedRow(
        'Timer',
        'trophy',
        s.timer,
        [
          { value: 'auto', label: 'Auto' },
          { value: 'on', label: 'Show' },
          { value: 'off', label: 'Hide' },
        ],
        (v) => void app.updateSettings({ timer: v }),
      ),
      h('p', { class: 'hint-text' }, 'Auto hides the timer for puzzles of 24 pieces or fewer.'),
      h(
        'button',
        {
          type: 'button',
          class: 'row row-btn',
          on: {
            click: () => {
              m.close();
              showInstallSheet(true);
            },
          },
        },
        svg(icons.download),
        h('span', { class: 'row-label' }, 'Install app'),
      ),
    ),
    h(
      'details',
      { class: 'about' },
      h('summary', null, svg(icons.info), h('span', { class: 'row-label' }, 'About & credits')),
      h(
        'p',
        null,
        'Cozy Jigsaw runs entirely on this device. No accounts, no ads, no tracking. Your own pictures are never uploaded.',
      ),
      h(
        'p',
        null,
        'Sounds are made live in the browser. The starter pictures and the icon are original artwork made for this game.',
      ),
      credits.length
        ? h(
            'ul',
            { class: 'credits' },
            credits.map((c) => h('li', null, h('strong', null, c.title), ` — ${c.credit}`)),
          )
        : null,
    ),
    h(
      'div',
      { class: 'danger-zone' },
      h(
        'button',
        {
          type: 'button',
          class: 'btn btn-quiet btn-small',
          on: {
            click: async () => {
              const ok = await confirmDialog({
                title: 'Clear all data?',
                message:
                  'This deletes your pictures, puzzles in progress, best times and settings from this device. It can’t be undone.',
                confirm: 'Delete everything',
                icon: 'trash',
              });
              if (!ok) return;
              await Promise.all([savesTable.clear(), picturesTable.clear(), kvTable.clear()]);
              try {
                await caches.delete(CATALOG_CACHE);
              } catch {
                /* ignore */
              }
              m.close();
              toast('All data cleared.');
              app.settings = {
                ...app.settings,
                ...{
                  sound: true,
                  haptics: true,
                  reducedMotion: 'auto',
                  timer: 'auto',
                  rotation: false,
                },
              };
              app.applySettings();
              app.goHome();
            },
          },
        },
        svg(icons.trash),
        'Clear all data',
      ),
    ),
    h(
      'button',
      {
        type: 'button',
        class: 'btn btn-primary btn-big',
        autofocus: true,
        on: { click: () => m.close() },
      },
      'Done',
    ),
  );
  const m = modal(content, { label: 'Settings', sheet: true });
}
