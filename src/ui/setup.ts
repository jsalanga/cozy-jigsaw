import type { App, PictureInfo } from '../app';
import { chooseGrid, DIFFICULTIES, GROUP_LABELS, type DifficultyGroup } from '../core/difficulty';
import { formatTime, h, svg } from './dom';
import { icons } from './icons';
import { iconButton } from './widgets';

function gridOverlay(rows: number, cols: number): SVGSVGElement {
  let lines = '';
  for (let c = 1; c < cols; c++)
    lines += `<line x1="${(c / cols) * 100}" y1="0" x2="${(c / cols) * 100}" y2="100"/>`;
  for (let r = 1; r < rows; r++)
    lines += `<line x1="0" y1="${(r / rows) * 100}" x2="100" y2="${(r / rows) * 100}"/>`;
  const sw = Math.max(0.5, Math.min(2.2, 9 / Math.max(rows, cols)));
  return svg(
    `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><g stroke="#fff" stroke-width="${sw}" vector-effect="non-scaling-stroke" opacity=".95">${lines}</g></svg>`,
    'grid-overlay',
  );
}

export function renderSetup(app: App, pic: PictureInfo): HTMLElement {
  const aspect = pic.width / pic.height;
  let rotation = app.settings.rotation;
  const root = h('main', {
    class: 'screen setup',
    'aria-label': `Choose puzzle size for ${pic.title}`,
  });
  const rotToggle = h('input', {
    type: 'checkbox',
    role: 'switch',
    class: 'switch-input',
  }) as HTMLInputElement;
  rotToggle.checked = rotation;
  const cardsHost = h('div', { class: 'diff-groups' });

  const renderCards = () => {
    cardsHost.replaceChildren();
    const groups = new Map<DifficultyGroup, HTMLElement>();
    for (const d of DIFFICULTIES) {
      if (!groups.has(d.group)) {
        const list = h('div', { class: 'diff-list' });
        groups.set(d.group, list);
        cardsHost.append(
          h(
            'div',
            { class: `diff-group diff-${d.group}` },
            h('h3', { class: 'diff-group-title' }, GROUP_LABELS[d.group]),
            list,
          ),
        );
      }
      const { rows, cols } = chooseGrid(aspect, d.target);
      const n = rows * cols;
      const save = app.savesFor(pic).find((s) => s.target === d.target);
      const best = app.bestFor(pic, d.target, save ? save.rotation : rotation);
      const label = `${n} pieces${save ? `, continue, ${Math.round(save.progress * 100)} percent done` : ''}${best ? `, best time ${formatTime(best)}` : ''}`;
      groups.get(d.group)!.append(
        h(
          'button',
          {
            type: 'button',
            class: `diff-card ${save ? 'has-save' : ''}`,
            'aria-label': label,
            'data-autofocus': d.target === 6 ? '' : undefined,
            on: { click: () => void app.startPuzzle(pic, d.target, { rotation }) },
          },
          h(
            'span',
            { class: 'diff-thumb', style: `aspect-ratio:${aspect}` },
            h('img', { src: pic.thumb, alt: '', draggable: 'false' }),
            gridOverlay(rows, cols),
            save
              ? h(
                  'span',
                  { class: 'diff-continue' },
                  svg(icons.play, 'icon icon-sm'),
                  `${Math.round(save.progress * 100)}%`,
                )
              : null,
          ),
          h('span', { class: 'diff-count' }, svg(icons.piece, 'icon icon-sm'), String(n)),
          best
            ? h('span', { class: 'diff-best' }, svg(icons.trophy, 'icon icon-sm'), formatTime(best))
            : null,
        ),
      );
    }
  };
  rotToggle.addEventListener('change', () => {
    rotation = rotToggle.checked;
    void app.updateSettings({ rotation });
    renderCards();
  });
  renderCards();

  root.append(
    h(
      'header',
      { class: 'topbar' },
      iconButton('back', 'Back', () => app.back(), { class: 'btn-ghost' }),
      h('h1', { class: 'setup-title' }, pic.title),
      iconButton('gear', 'Settings', () => app.openSettings(), { class: 'btn-ghost' }),
    ),
    h(
      'div',
      { class: 'setup-body' },
      h(
        'div',
        { class: 'setup-hero' },
        h('img', {
          src: pic.thumb,
          alt: pic.title,
          class: 'setup-img',
          style: `aspect-ratio:${aspect}`,
        }),
        pic.credit ? h('p', { class: 'credit' }, pic.credit) : null,
        h(
          'label',
          { class: 'row rot-row' },
          svg(icons.rotate),
          h(
            'span',
            { class: 'row-label' },
            'Turned pieces',
            h('small', null, 'Tricky: pieces start rotated. Tap a piece to turn it.'),
          ),
          rotToggle,
          h('span', { class: 'switch', 'aria-hidden': 'true' }),
        ),
      ),
      cardsHost,
    ),
  );
  return root;
}
