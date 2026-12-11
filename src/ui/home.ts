import { showPictureTips } from './pictureTips';
import type { App, PictureInfo } from '../app';
import { h, svg } from './dom';
import { icons } from './icons';
import { addPictureFlow, attachDropAndPaste } from './addPicture';
import { confirmDialog, iconButton } from './widgets';

function progressRing(p: number): SVGSVGElement {
  const r = 15,
    c = 2 * Math.PI * r;
  return svg(
    `<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="${r}" fill="rgba(255,255,255,.92)" stroke="#e9dccb" stroke-width="4"/><circle cx="18" cy="18" r="${r}" fill="none" stroke="#1c6f66" stroke-width="4" stroke-linecap="round" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 18 18)"/></svg>`,
    'ring',
  );
}

function pictureTile(app: App, pic: PictureInfo, opts: { deletable?: boolean } = {}): HTMLElement {
  const saves = app.savesFor(pic);
  const best = saves.reduce((m, s) => Math.max(m, s.progress), 0);
  const done = app.completed.has(pic.key);
  const status = saves.length
    ? `in progress, ${Math.round(best * 100)} percent`
    : done
      ? 'finished before'
      : '';
  const tile = h(
    'div',
    { class: 'tile-wrap' },
    h(
      'button',
      {
        type: 'button',
        class: 'tile',
        'aria-label': `${pic.title}${status ? `, ${status}` : ''}`,
        on: { click: () => app.openPicture(pic) },
      },
      h(
        'span',
        { class: 'tile-img' },
        h('img', {
          src: pic.thumb,
          alt: '',
          loading: 'lazy',
          decoding: 'async',
          draggable: 'false',
        }),
      ),
      h('span', { class: 'tile-title' }, pic.title),
      saves.length
        ? h('span', { class: 'badge badge-progress', title: 'In progress' }, progressRing(best))
        : null,
      done && !saves.length
        ? h('span', { class: 'badge badge-done', title: 'Finished' }, svg(icons.star))
        : null,
    ),
  );
  if (opts.deletable) {
    tile.append(
      iconButton(
        'trash',
        `Delete ${pic.title}`,
        async () => {
          const ok = await confirmDialog({
            title: 'Delete this picture?',
            message: 'It will be removed from this device, along with any puzzle in progress.',
            confirm: 'Delete',
            icon: 'trash',
          });
          if (ok) await app.removeUserPicture(pic);
        },
        { class: 'tile-delete' },
      ),
    );
  }
  return tile;
}

export function renderHome(app: App): HTMLElement {
  const root = h('main', { class: 'screen home', 'aria-label': 'Home' });
  root.append(
    h(
      'header',
      { class: 'topbar' },
      h(
        'div',
        { class: 'brand' },
        h('img', {
          src: `${import.meta.env.BASE_URL}icons/favicon.svg`,
          alt: '',
          class: 'brand-icon',
        }),
        h('h1', null, 'Cozy Jigsaw'),
      ),
      iconButton('gear', 'Settings', () => app.openSettings(), { class: 'btn-ghost' }),
    ),
  );

  // Continue cards
  const cont = app.saves
    .map((s) => ({ s, pic: app.pictureFor(s.image) }))
    .filter((x): x is { s: typeof x.s; pic: PictureInfo } => !!x.pic);
  if (cont.length) {
    root.append(
      h(
        'section',
        { class: 'section', 'aria-labelledby': 'h-continue' },
        h('h2', { id: 'h-continue', class: 'section-title' }, svg(icons.play), 'Continue'),
        h(
          'div',
          { class: 'continue-row' },
          cont.map(({ s, pic }, i) =>
            h(
              'button',
              {
                type: 'button',
                class: 'continue-card',
                'data-autofocus': i === 0 ? '' : undefined,
                'aria-label': `Continue ${pic.title}, ${s.rows * s.cols} pieces, ${Math.round(s.progress * 100)} percent done`,
                on: { click: () => void app.startPuzzle(pic, s.target) },
              },
              h(
                'span',
                { class: 'continue-img' },
                h('img', { src: pic.thumb, alt: '', draggable: 'false' }),
              ),
              h(
                'span',
                { class: 'continue-meta' },
                h(
                  'span',
                  { class: 'continue-count' },
                  svg(icons.piece),
                  String(s.rows * s.cols),
                  s.rotation ? svg(icons.rotate, 'icon icon-sm') : null,
                ),
                h(
                  'span',
                  { class: 'bar' },
                  h('span', {
                    class: 'bar-fill',
                    style: `width:${Math.max(3, Math.round(s.progress * 100))}%`,
                  }),
                ),
                h('span', { class: 'continue-pct' }, `${Math.round(s.progress * 100)}%`),
              ),
            ),
          ),
        ),
      ),
    );
  }

  // My pictures
  const fileInput = h('input', {
    type: 'file',
    accept: 'image/*',
    class: 'visually-hidden',
    tabindex: '-1',
    'aria-hidden': 'true',
  }) as HTMLInputElement;
  fileInput.addEventListener('change', () => {
    const f = fileInput.files?.[0];
    fileInput.value = '';
    if (f) void addPictureFlow(app, f);
  });
  const mine = app.myPictures();
  root.append(
    h(
      'section',
      { class: 'section', 'aria-labelledby': 'h-mine' },
      h('h2', { id: 'h-mine', class: 'section-title' }, svg(icons.camera), 'My pictures'),
      h(
        'div',
        { class: 'grid' },
        h(
          'div',
          { class: 'tile-wrap' },
          h(
            'button',
            { type: 'button', class: 'tile tile-add', on: { click: () => fileInput.click() } },
            h('span', { class: 'tile-img' }, svg(icons.plus, 'icon add-plus')),
            h('span', { class: 'tile-title' }, 'Add a picture'),
          ),
        ),
        mine.map((p) => pictureTile(app, p, { deletable: true })),
      ),
      h(
        'div',
        { class: 'mine-notes' },
        h(
          'p',
          { class: 'privacy' },
          svg(icons.check, 'icon icon-sm'),
          'Your pictures stay on this device. They are never uploaded.',
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-quiet btn-small tips-link',
            on: { click: () => showPictureTips(() => fileInput.click()) },
          },
          svg(icons.image, 'icon icon-sm'),
          'Picture tips',
        ),
      ),
      fileInput,
    ),
  );

  // Catalog
  const pics = app.catalogPictures();
  const cats = app.catalog.categories.length
    ? app.catalog.categories
    : [...new Set(pics.map((p) => p.category ?? ''))].map((id) => ({ id, title: id }));
  for (const c of cats) {
    const inCat = pics.filter((p) => p.category === c.id);
    if (!inCat.length) continue;
    root.append(
      h(
        'section',
        { class: 'section', 'aria-labelledby': `h-cat-${c.id}` },
        h('h2', { id: `h-cat-${c.id}`, class: 'section-title' }, svg(icons.image), c.title),
        h(
          'div',
          { class: 'grid' },
          inCat.map((p) => pictureTile(app, p)),
        ),
      ),
    );
  }
  if (!pics.length) {
    root.append(h('p', { class: 'empty' }, 'No catalog pictures yet. Add one of your own above!'));
  }

  attachDropAndPaste(root, app);
  return root;
}
