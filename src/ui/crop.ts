import type { Crop } from '../images';
import { h } from './dom';
import { sharpnessHint } from './pictureTips';
import { modal } from './widgets';

type Ratio = 'free' | '1:1' | '4:3' | '3:4';
const RATIOS: { id: Ratio; label: string; value: number | null }[] = [
  { id: 'free', label: 'Free', value: null },
  { id: '1:1', label: 'Square', value: 1 },
  { id: '4:3', label: '4:3', value: 4 / 3 },
  { id: '3:4', label: '3:4', value: 3 / 4 },
];

/** Let the player crop a picture. Resolves with a crop in source pixels, or null if cancelled. */
export function cropDialog(src: CanvasImageSource, w: number, h0: number): Promise<Crop | null> {
  return new Promise((resolve) => {
    let result: Crop | null = null;
    let crop: Crop = { x: 0, y: 0, w, h: h0 };
    let ratio: number | null = null;

    const canvas = h('canvas', {
      class: 'crop-canvas',
      'aria-hidden': 'true',
    }) as HTMLCanvasElement;
    const box = h('div', {
      class: 'crop-box',
      tabindex: '0',
      'aria-label': 'Crop area. Drag to move; use arrow keys to nudge.',
    });
    const handles = (['nw', 'ne', 'sw', 'se'] as const).map((c) =>
      h('div', { class: `crop-handle crop-${c}`, 'data-c': c }),
    );
    box.append(...handles);
    const stage = h('div', { class: 'crop-stage' }, canvas, box);

    const fitCanvas = () => {
      const maxW = Math.min(window.innerWidth - 48, 720);
      const maxH = Math.min(window.innerHeight - 330, 720);
      const s = Math.min(maxW / w, maxH / h0, 1);
      canvas.width = Math.round(w * s);
      canvas.height = Math.round(h0 * s);
      canvas.getContext('2d')!.drawImage(src, 0, 0, canvas.width, canvas.height);
      stage.style.width = `${canvas.width}px`;
      stage.style.height = `${canvas.height}px`;
      place();
    };
    const scale = () => canvas.width / w;
    const hint = h('p', { class: 'crop-hint', role: 'status', 'aria-live': 'polite' });
    let lastHint = '';
    const updateHint = () => {
      const q = sharpnessHint(crop.w, crop.h);
      if (q.text === lastHint) return;
      lastHint = q.text;
      hint.className = `crop-hint crop-hint-${q.level}`;
      hint.textContent = q.text;
    };
    const place = () => {
      updateHint();
      const s = scale();
      Object.assign(box.style, {
        left: `${crop.x * s}px`,
        top: `${crop.y * s}px`,
        width: `${crop.w * s}px`,
        height: `${crop.h * s}px`,
      });
    };
    const clamp = () => {
      crop.w = Math.max(32, Math.min(w, crop.w));
      crop.h = Math.max(32, Math.min(h0, crop.h));
      crop.x = Math.max(0, Math.min(w - crop.w, crop.x));
      crop.y = Math.max(0, Math.min(h0 - crop.h, crop.y));
    };
    const applyRatio = (r: number | null) => {
      ratio = r;
      if (r) {
        const cx = crop.x + crop.w / 2,
          cy = crop.y + crop.h / 2;
        let cw = w,
          ch = w / r;
        if (ch > h0) {
          ch = h0;
          cw = h0 * r;
        }
        crop = { x: cx - cw / 2, y: cy - ch / 2, w: cw, h: ch };
      } else crop = { x: 0, y: 0, w, h: h0 };
      clamp();
      place();
    };

    let drag: { mode: string; sx: number; sy: number; start: Crop } | null = null;
    box.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      box.setPointerCapture(e.pointerId);
      const c = (e.target as HTMLElement).dataset.c ?? 'move';
      drag = { mode: c, sx: e.clientX, sy: e.clientY, start: { ...crop } };
    });
    box.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const s = scale();
      const dx = (e.clientX - drag.sx) / s,
        dy = (e.clientY - drag.sy) / s;
      const st = drag.start;
      if (drag.mode === 'move') {
        crop = { ...st, x: st.x + dx, y: st.y + dy };
      } else {
        const west = drag.mode.includes('w'),
          north = drag.mode.includes('n');
        let nw = Math.max(32, st.w + (west ? -dx : dx));
        let nh = Math.max(32, st.h + (north ? -dy : dy));
        if (ratio) {
          if (Math.abs(dx) > Math.abs(dy)) nh = nw / ratio;
          else nw = nh * ratio;
        }
        // Keep the opposite corner fixed and stay inside the picture.
        const ax = west ? st.x + st.w : st.x,
          ay = north ? st.y + st.h : st.y;
        const maxW = west ? ax : w - ax,
          maxH = north ? ay : h0 - ay;
        const k = Math.min(1, maxW / nw, maxH / nh);
        if (ratio) {
          nw *= k;
          nh *= k;
        } else {
          nw = Math.min(nw, maxW);
          nh = Math.min(nh, maxH);
        }
        crop = { x: west ? ax - nw : ax, y: north ? ay - nh : ay, w: nw, h: nh };
      }
      clamp();
      place();
    });
    const end = () => (drag = null);
    box.addEventListener('pointerup', end);
    box.addEventListener('pointercancel', end);
    box.addEventListener('keydown', (e) => {
      const step = Math.max(w, h0) * 0.02;
      const d: Record<string, [number, number]> = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, -step],
        ArrowDown: [0, step],
      };
      const v = d[e.key];
      if (!v) return;
      e.preventDefault();
      crop.x += v[0];
      crop.y += v[1];
      clamp();
      place();
    });

    const seg = h('div', { class: 'segmented', role: 'radiogroup', 'aria-label': 'Crop shape' });
    for (const r of RATIOS) {
      const input = h('input', {
        type: 'radio',
        name: 'crop-ratio',
        value: r.id,
      }) as HTMLInputElement;
      input.checked = r.id === 'free';
      input.addEventListener('change', () => input.checked && applyRatio(r.value));
      seg.append(h('label', null, input, h('span', null, r.label)));
    }

    const m = modal(
      h(
        'div',
        { class: 'crop' },
        h('h2', null, 'Crop your picture'),
        h('p', { class: 'crop-tip' }, 'Keep the most colourful part. Drag the corners to crop.'),
        stage,
        hint,
        seg,
        h(
          'div',
          { class: 'confirm-actions' },
          h('button', { type: 'button', class: 'btn', on: { click: () => m.close() } }, 'Cancel'),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-primary',
              autofocus: true,
              on: {
                click: () => {
                  result = {
                    x: Math.round(crop.x),
                    y: Math.round(crop.y),
                    w: Math.round(crop.w),
                    h: Math.round(crop.h),
                  };
                  m.close();
                },
              },
            },
            'Use this picture',
          ),
        ),
      ),
      {
        label: 'Crop your picture',
        onClose: () => {
          window.removeEventListener('resize', fitCanvas);
          resolve(result);
        },
        class: 'modal-wide',
      },
    );
    window.addEventListener('resize', fitCanvas);
    fitCanvas();
  });
}
