import { h, svg } from './dom';
import { icons } from './icons';
import { modal } from './widgets';

/** Short side (in pixels) at which a crop is sharp enough for every puzzle size. */
export const SHARP_SIDE = 1000;
/** Short side below which a crop is best kept to small puzzles. */
export const SMALL_SIDE = 500;

/** How well a cropped picture will hold up as a puzzle, from its pixel size. */
export function sharpnessHint(
  w: number,
  h0: number,
): { level: 'good' | 'ok' | 'small'; text: string } {
  const side = Math.min(w, h0);
  if (side >= SHARP_SIDE) return { level: 'good', text: 'Sharp enough for any puzzle size' };
  if (side >= SMALL_SIDE) return { level: 'ok', text: 'Good for puzzles up to about 100 pieces' };
  return { level: 'small', text: 'Small picture: best for 24 pieces or fewer' };
}

const TIPS: {
  icon: keyof typeof icons;
  kind: 'do' | 'dont' | 'info';
  title: string;
  text: string;
}[] = [
  {
    icon: 'star',
    kind: 'do',
    title: 'Bright and colourful',
    text: 'Pictures with lots of colours and details make the best puzzles: people, pets, toys, flowers, a favourite place.',
  },
  {
    icon: 'close',
    kind: 'dont',
    title: 'Not too plain, dark or blurry',
    text: 'Big areas of one colour, like sky or a white wall, give pieces that all look the same.',
  },
  {
    icon: 'image',
    kind: 'info',
    title: 'Big enough',
    text: 'Photos from a phone or tablet camera are perfect. Small pictures (under about 1000 pixels across) work best as smaller puzzles.',
  },
  {
    icon: 'camera',
    kind: 'info',
    title: 'Photos and screenshots',
    text: 'JPEG, PNG, HEIC and WebP all work. You can crop to the part you like after choosing.',
  },
  {
    icon: 'check',
    kind: 'do',
    title: 'Stays on this device',
    text: 'Your pictures are saved here only. They are never uploaded.',
  },
];

/** A friendly guide to choosing a picture, with a button to pick one. */
export function showPictureTips(onChoose: () => void): void {
  const m = modal(
    h(
      'div',
      { class: 'tips' },
      h('h2', null, svg(icons.image), 'Picture tips'),
      h(
        'ul',
        { class: 'tips-list' },
        TIPS.map((t) =>
          h(
            'li',
            { class: `tip tip-${t.kind}` },
            h('span', { class: 'tip-icon' }, svg(icons[t.icon])),
            h('span', { class: 'tip-text' }, h('strong', null, t.title), t.text),
          ),
        ),
      ),
      h(
        'div',
        { class: 'confirm-actions' },
        h('button', { type: 'button', class: 'btn', on: { click: () => m.close() } }, 'Close'),
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-primary',
            autofocus: true,
            on: {
              click: () => {
                m.close();
                onChoose();
              },
            },
          },
          svg(icons.plus),
          'Choose a picture',
        ),
      ),
    ),
    { label: 'Picture tips' },
  );
}
