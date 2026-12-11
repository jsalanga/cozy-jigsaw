import type { App } from '../app';
import { decodeImage, processImage, sourceSize } from '../images';
import { addPicture } from '../storage/pictures';
import { cropDialog } from './crop';
import { h } from './dom';
import { toast } from './widgets';

const CANT_OPEN = 'That picture couldn’t be opened. Try a JPEG or PNG photo.';

function titleFrom(name: string, n: number): string {
  const base = name
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .trim();
  if (!base || /^(img|image|dsc|pxl|photo)\s*\d*/i.test(base) || base.length > 40)
    return `My picture ${n}`;
  return base.charAt(0).toUpperCase() + base.slice(1);
}

export async function addPictureFlow(app: App, file: File | Blob): Promise<void> {
  if (file.type && !file.type.startsWith('image/')) {
    toast(CANT_OPEN);
    return;
  }
  let src: ImageBitmap | HTMLImageElement;
  try {
    src = await decodeImage(file);
  } catch {
    toast(CANT_OPEN, { duration: 6000 });
    return;
  }
  const { w, h: hh } = sourceSize(src);
  if (w < 16 || hh < 16) {
    toast(CANT_OPEN);
    return;
  }
  const crop = await cropDialog(src, w, hh);
  if (!crop) return;
  const busy = h(
    'div',
    { class: 'loading', role: 'status' },
    h('div', { class: 'spinner' }),
    'Saving your picture…',
  );
  document.body.appendChild(busy);
  try {
    const out = await processImage(src, crop);
    const id = `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
    const name = 'name' in file && typeof file.name === 'string' ? file.name : '';
    await addPicture({
      id,
      title: titleFrom(name, app.userPictures.length + 1),
      created: Date.now(),
      ...out,
    });
    await app.refresh();
    const pic = app.pictureFor({ kind: 'user', id });
    if (pic) app.openPicture(pic);
  } catch {
    toast('Sorry, that picture couldn’t be saved on this device.', { duration: 6000 });
  } finally {
    busy.remove();
    if ('close' in src) src.close();
  }
}

/** Drag-and-drop and paste (desktop) onto the home screen. */
export function attachDropAndPaste(root: HTMLElement, app: App): void {
  let depth = 0;
  root.addEventListener('dragenter', (e) => {
    if (!e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault();
    depth++;
    root.classList.add('is-drop-target');
  });
  root.addEventListener('dragover', (e) => {
    if (e.dataTransfer?.types.includes('Files')) e.preventDefault();
  });
  root.addEventListener('dragleave', () => {
    depth = Math.max(0, depth - 1);
    if (!depth) root.classList.remove('is-drop-target');
  });
  root.addEventListener('drop', (e) => {
    e.preventDefault();
    depth = 0;
    root.classList.remove('is-drop-target');
    const f = [...(e.dataTransfer?.files ?? [])][0];
    if (f) void addPictureFlow(app, f);
  });
  const onPaste = (e: ClipboardEvent) => {
    if (!root.isConnected) {
      document.removeEventListener('paste', onPaste);
      return;
    }
    const item = [...(e.clipboardData?.items ?? [])].find(
      (i) => i.kind === 'file' && i.type.startsWith('image/'),
    );
    const f = item?.getAsFile();
    if (f) {
      e.preventDefault();
      void addPictureFlow(app, f);
    }
  };
  document.addEventListener('paste', onPaste);
}
