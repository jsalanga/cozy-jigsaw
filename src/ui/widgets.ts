import { h, svg } from './dom';
import { icons, type IconName } from './icons';

export function iconButton(
  icon: IconName,
  label: string,
  onClick: (e: MouseEvent) => void,
  opts: { showLabel?: boolean; class?: string; pressed?: boolean } = {},
): HTMLButtonElement {
  const b = h(
    'button',
    {
      type: 'button',
      class: `icon-btn ${opts.class ?? ''}`,
      'aria-label': label,
      title: label,
      on: { click: onClick as (e: never) => void },
    },
    svg(icons[icon]),
    opts.showLabel ? h('span', { class: 'icon-btn-label' }, label) : null,
  );
  if (opts.pressed !== undefined) b.setAttribute('aria-pressed', String(opts.pressed));
  return b;
}

export function setPressed(b: HTMLElement, on: boolean): void {
  b.setAttribute('aria-pressed', String(on));
}

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

export interface ModalHandle {
  el: HTMLElement;
  close: () => void;
}

/** A centred (or bottom-sheet) modal with Escape-to-close and a simple focus trap. */
export function modal(
  content: HTMLElement,
  opts: {
    label: string;
    onClose?: () => void;
    sheet?: boolean;
    dismissable?: boolean;
    class?: string;
  } = { label: '' },
): ModalHandle {
  const prevFocus = document.activeElement as HTMLElement | null;
  const card = h(
    'div',
    {
      class: `modal-card ${opts.class ?? ''}`,
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': opts.label,
    },
    content,
  );
  const backdrop = h('div', { class: `modal-backdrop ${opts.sheet ? 'is-sheet' : ''}` }, card);
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey, true);
    backdrop.classList.add('is-leaving');
    setTimeout(() => backdrop.remove(), 160);
    opts.onClose?.();
    prevFocus?.focus?.();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && opts.dismissable !== false) {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === 'Tab') {
      const f = [...card.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (x) => !x.hasAttribute('disabled'),
      );
      if (!f.length) return;
      const first = f[0]!,
        last = f[f.length - 1]!;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };
  backdrop.addEventListener('pointerdown', (e) => {
    if (e.target === backdrop && opts.dismissable !== false) close();
  });
  document.addEventListener('keydown', onKey, true);
  document.body.appendChild(backdrop);
  requestAnimationFrame(() => {
    const f =
      card.querySelector<HTMLElement>('[autofocus]') ?? card.querySelector<HTMLElement>(FOCUSABLE);
    f?.focus();
  });
  return { el: backdrop, close };
}

/** Ask before a destructive action. Resolves true if confirmed. */
export function confirmDialog(o: {
  title: string;
  message?: string;
  confirm: string;
  cancel?: string;
  icon?: IconName;
}): Promise<boolean> {
  return new Promise((resolve) => {
    let result = false;
    const m = modal(
      h(
        'div',
        { class: 'confirm' },
        o.icon ? h('div', { class: 'confirm-icon' }, svg(icons[o.icon])) : null,
        h('h2', null, o.title),
        o.message ? h('p', null, o.message) : null,
        h(
          'div',
          { class: 'confirm-actions' },
          h(
            'button',
            { type: 'button', class: 'btn', autofocus: true, on: { click: () => m.close() } },
            o.cancel ?? 'Keep it',
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-danger',
              on: {
                click: () => {
                  result = true;
                  m.close();
                },
              },
            },
            o.confirm,
          ),
        ),
      ),
      { label: o.title, onClose: () => resolve(result) },
    );
  });
}

let toastHost: HTMLElement | null = null;

/** Small non-blocking message at the bottom of the screen. */
export function toast(
  message: string,
  opts: { action?: { label: string; run: () => void }; duration?: number; id?: string } = {},
): () => void {
  if (!toastHost) {
    toastHost = h('div', { class: 'toast-host', role: 'status', 'aria-live': 'polite' });
    document.body.appendChild(toastHost);
  }
  if (opts.id) toastHost.querySelector(`[data-id="${opts.id}"]`)?.remove();
  const close = () => {
    el.classList.add('is-leaving');
    setTimeout(() => el.remove(), 200);
  };
  const el = h(
    'div',
    { class: 'toast', 'data-id': opts.id ?? '' },
    h('span', null, message),
    opts.action
      ? h(
          'button',
          {
            type: 'button',
            class: 'btn btn-small btn-primary',
            on: {
              click: () => {
                close();
                opts.action!.run();
              },
            },
          },
          opts.action.label,
        )
      : null,
    h(
      'button',
      { type: 'button', class: 'toast-x', 'aria-label': 'Dismiss', on: { click: close } },
      svg(icons.close),
    ),
  );
  toastHost.appendChild(el);
  if (opts.duration !== 0) setTimeout(close, opts.duration ?? 4000);
  return close;
}

export function switchRow(
  label: string,
  icon: IconName,
  value: boolean,
  onChange: (v: boolean) => void,
): HTMLElement {
  const input = h('input', {
    type: 'checkbox',
    role: 'switch',
    class: 'switch-input',
  }) as HTMLInputElement;
  input.checked = value;
  input.addEventListener('change', () => onChange(input.checked));
  return h(
    'label',
    { class: 'row' },
    svg(icons[icon]),
    h('span', { class: 'row-label' }, label),
    input,
    h('span', { class: 'switch', 'aria-hidden': 'true' }),
  );
}

export function segmentedRow<T extends string>(
  label: string,
  icon: IconName,
  value: T,
  options: { value: T; label: string }[],
  onChange: (v: T) => void,
): HTMLElement {
  const name = `seg-${Math.random().toString(36).slice(2)}`;
  const group = h('div', { class: 'segmented', role: 'radiogroup', 'aria-label': label });
  for (const o of options) {
    const input = h('input', { type: 'radio', name, value: o.value }) as HTMLInputElement;
    input.checked = o.value === value;
    input.addEventListener('change', () => input.checked && onChange(o.value));
    group.append(h('label', null, input, h('span', null, o.label)));
  }
  return h(
    'div',
    { class: 'row row-col' },
    h('div', { class: 'row-head' }, svg(icons[icon]), h('span', { class: 'row-label' }, label)),
    group,
  );
}
