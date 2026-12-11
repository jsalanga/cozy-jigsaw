import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { resolve } from 'node:path';
import { buildCatalog } from './scripts/build-catalog.mjs';

// GitHub Pages serves the site from /<repo>/; the deploy workflow sets BASE_PATH.
const rawBase = process.env.BASE_PATH ?? '/';
const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

const APP_NAME = 'Cozy Jigsaw';
const THEME = '#f7efe3';

/** Regenerates the catalog when the dev server starts and whenever catalog/ changes. */
function catalogPlugin(): Plugin {
  const dir = resolve(import.meta.dirname, 'catalog');
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    name: 'puzzle-catalog',
    apply: 'serve',
    async configureServer(server) {
      await buildCatalog();
      server.watcher.add(dir);
      const onChange = (file: string) => {
        if (!resolve(file).startsWith(dir)) return;
        clearTimeout(timer);
        timer = setTimeout(async () => {
          try {
            await buildCatalog();
            server.ws.send({ type: 'full-reload' });
          } catch (err) {
            server.config.logger.error(`[catalog] ${(err as Error).message}`);
          }
        }, 250);
      };
      server.watcher.on('add', onChange);
      server.watcher.on('change', onChange);
      server.watcher.on('unlink', onChange);
    },
  };
}

export default defineConfig({
  base,
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  plugins: [
    catalogPlugin(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/favicon.svg', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'],
      manifest: {
        id: base,
        name: APP_NAME,
        short_name: 'Jigsaw',
        description:
          'Jigsaw puzzles on a cozy 3D table, for little kids, big kids and grown-ups. Works offline.',
        theme_color: THEME,
        background_color: THEME,
        display: 'standalone',
        orientation: 'any',
        start_url: base,
        scope: base,
        categories: ['games', 'kids', 'entertainment'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: 'icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // App shell, catalog manifest and thumbnails are precached; full pictures are cached on use.
        globPatterns: ['**/*.{js,css,html,svg,png,webp,json,webmanifest}'],
        globIgnores: ['catalog/full/**'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes('/catalog/full/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'catalog-full',
              expiration: { maxEntries: 400 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
});
