import { registerSW } from 'virtual:pwa-register';
import { assetUrl, type Catalog } from './catalog';
import { toast } from './ui/widgets';

export const CATALOG_CACHE = 'catalog-full';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<() => void>();

// Capture as early as possible: Chromium fires this once, soon after load.
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e as BeforeInstallPromptEvent;
  promptListeners.forEach((f) => f());
});
window.addEventListener('appinstalled', () => {
  deferredPrompt = null;
  promptListeners.forEach((f) => f());
});

export const canPromptInstall = (): boolean => !!deferredPrompt;
export const onInstallPromptChange = (f: () => void): (() => void) => {
  promptListeners.add(f);
  return () => promptListeners.delete(f);
};

export async function promptInstall(): Promise<boolean> {
  const p = deferredPrompt;
  if (!p) return false;
  deferredPrompt = null;
  await p.prompt();
  const choice = await p.userChoice.catch(() => ({ outcome: 'dismissed' as const }));
  return choice.outcome === 'accepted';
}

export function isStandalone(): boolean {
  return (
    matchMedia('(display-mode: standalone)').matches ||
    matchMedia('(display-mode: fullscreen)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** Register the service worker and show a gentle toast when an update is waiting. */
export function setupServiceWorker(): void {
  if (!('serviceWorker' in navigator)) return;
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      // Never reload on our own: the player decides, even mid-puzzle.
      toast('Update available', {
        id: 'update',
        duration: 0,
        action: { label: 'Reload', run: () => void updateSW(true) },
      });
    },
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      let lastCheck = Date.now();
      const check = () => {
        if (!navigator.onLine) return;
        lastCheck = Date.now();
        void reg.update().catch(() => {});
      };
      // Check now and then while the app stays open…
      setInterval(check, 60 * 60 * 1000);
      // …and whenever it comes back to the foreground. Home-screen apps on iOS
      // resume without reloading and pause timers, so this is how they notice
      // a new version.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && Date.now() - lastCheck > 60 * 1000) {
          check();
        }
      });
    },
  });
}

/** Store a fetched full-size catalog picture for offline play. */
export async function cacheCatalogResponse(url: string, res: Response): Promise<void> {
  try {
    if (!('caches' in window) || !res.ok) return;
    const c = await caches.open(CATALOG_CACHE);
    await c.put(url, res);
  } catch {
    /* storage full or unavailable */
  }
}

/**
 * After install, download the full catalog pictures in the background so the catalog works
 * offline, but only on an unmetered connection (or, where that can't be detected, when the
 * whole catalog is small).
 */
export async function prefetchCatalog(catalog: Catalog): Promise<void> {
  if (!('caches' in window) || !('serviceWorker' in navigator)) return;
  try {
    await navigator.serviceWorker.ready;
  } catch {
    return;
  }
  const conn = (navigator as Navigator & { connection?: { type?: string; saveData?: boolean } })
    .connection;
  if (conn?.saveData) return;
  const total = catalog.images.reduce((n, i) => n + (i.bytes ?? 300_000), 0);
  const type = conn?.type;
  const unmetered = type === 'wifi' || type === 'ethernet';
  const metered = type === 'cellular' || type === 'bluetooth' || type === 'wimax';
  if (metered) return;
  if (!unmetered && total > 15 * 1024 * 1024) return;
  const cache = await caches.open(CATALOG_CACHE);
  for (const img of catalog.images) {
    const url = new URL(assetUrl(img.full), location.href).href;
    try {
      if (await cache.match(url)) continue;
      const res = await fetch(url, { priority: 'low' } as RequestInit);
      if (res.ok) await cache.put(url, res);
    } catch {
      return; // offline or storage trouble: try again next visit
    }
    await new Promise((r) => setTimeout(r, 50));
  }
}
