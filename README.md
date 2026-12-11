# Cozy Jigsaw

A jigsaw puzzle game for the whole family: a 4-year-old, a 10-year-old and an adult can each enjoy it on the same phone or tablet. Pick a picture from the built-in catalog or use one of your own photos, choose a size from 6 to 300 pieces, and put it together on a 3D wooden table with real lighting and playful animation.

- Runs entirely in the browser. No backend, accounts, analytics, ads or third-party requests.
- Your own photos are processed and stored on the device only. They are never uploaded.
- Installable PWA that works fully offline after the first visit.
- Hosted as static files on GitHub Pages (works from a sub-path like `https://<user>.github.io/<repo>/`).

## Running locally

Requires Node 22.12 or newer.

```sh
npm install
npm run dev        # dev server; builds the catalog and rebuilds it when catalog/ changes
npm test           # unit tests (Vitest)
npm run lint       # ESLint
npm run build      # catalog + type-check + production build into dist/
npm run preview    # serve dist/ locally
```

To try the production build under a sub-path, like GitHub Pages serves it:

```sh
BASE_PATH=/puzzle/ npm run build
npx vite preview --base /puzzle/
# open http://localhost:4173/puzzle/
```

(On Windows Git Bash, prefix the build with `MSYS_NO_PATHCONV=1` so `/puzzle/` isn't rewritten into a Windows path.)

The service worker only runs in the production build, so test offline behaviour with `preview`, not `dev`.

## Adding catalog pictures

The `catalog/` folder is the source of truth. To add a picture:

1. Drop a `.jpg`, `.jpeg`, `.png` or `.webp` file into a subfolder of `catalog/`. The subfolder is the category:
   `catalog/animals/red-panda.jpg` becomes **Red Panda** in **Animals**.
2. Commit and push to `main`. The deploy workflow builds and publishes it. Nothing else to change.

Details:

- Titles come from the file name (`red-panda`, `red_panda` and `red panda` all become "Red Panda").
- Files directly in `catalog/` go into a "Pictures" category. Nested folders deeper than one level are ignored with a warning.
- Other file types are skipped with a build warning.
- Pictures are resized to at most 2048 px (full) and about 400 px (thumbnail), converted to WebP, and given content-hashed file names, so replacing a picture busts caches automatically.
- EXIF rotation from cameras is applied.

### Optional metadata

Metadata is never required, and a missing or broken metadata file only prints a warning. You can override titles, add credits and set the sort order in `catalog/meta.json`:

```json
{
  "categories": {
    "animals": { "title": "Animals", "order": 1 }
  },
  "images": {
    "animals/red-panda.jpg": { "title": "Red Panda Nap", "credit": "Photo by Sam", "order": 2 }
  }
}
```

Or per folder in `catalog/<folder>/meta.json`:

```json
{
  "_category": { "title": "Cute Animals", "order": 1 },
  "red-panda.jpg": { "credit": "Photo by Sam" }
}
```

Credits appear under the picture on the setup screen and in Settings → About & credits. Lower `order` comes first; anything without an order is sorted by title after ordered items.

The starter pictures are original procedural illustrations made by `scripts/generate-starters.mjs`, and the icon by `scripts/generate-icons.mjs`. Both outputs are committed, so you only need to run them again (`npm run starters`, `npm run icons`) to change them.

## Deploying to GitHub Pages

1. Push this repository to GitHub.
2. In the repository, go to **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Push to `main` (or run the workflow manually). `.github/workflows/deploy.yml` installs dependencies, lints, runs the tests, builds with `BASE_PATH=/<repo-name>/`, and deploys with the official Pages actions.

If you serve from a custom domain at the root, change `BASE_PATH` in the workflow to `/`.

## Offline and updates

- The service worker (Workbox via `vite-plugin-pwa`) precaches the app shell, icons, the catalog manifest and all thumbnails.
- Full-size catalog pictures are cached the first time they are played. After install, the app also downloads the rest in the background: always on Wi-Fi or Ethernet, never on cellular or with Data Saver on, and where the connection type can't be detected (Safari, Firefox) only when the whole catalog is under 15 MB. The starter catalog is about 1 MB.
- Saves, your own pictures, best times and settings live in IndexedDB, so resuming and "My pictures" work offline. The app asks the browser to keep this storage persistent after the first upload or save.
- When a new version is deployed, a small "Update available · Reload" toast appears. The app never reloads by itself, even mid-puzzle. The player decides when.

## How it's built

- **Vite + strict TypeScript**, no UI framework: plain DOM and CSS for menus and HUD.
- **`src/core/`**: pure logic with no DOM or Three.js, fully unit tested. It covers the seeded PRNG, grid choice, cut generation, the piece/group model with snapping and rotation, scatter/tidy layout, and the save format.
- **`src/scene/`**: Three.js: extruded, bevelled piece geometry, procedural table and board textures, lighting, camera, animation.
- **`src/game/`**: the play controller that connects input, model, scene, timer and saving.
- **`src/ui/`**: screens, HUD, dialogs, install sheet, crop tool, confetti, hint.
- **`src/storage/`**: IndexedDB tables (via `idb-keyval`) with an in-memory fallback.
- **`src/audio/`**: all sounds are synthesised with the Web Audio API; no audio files.
- **`scripts/build-catalog.mjs`**: the catalog pipeline (uses `sharp`). It runs in `npm run dev` (with a file watcher) and `npm run build`.

## Design decisions

These are the notable choices, recorded so they can be reviewed.

**Puzzle model**

- Every group of joined pieces has one rigid transform: translation plus a quarter-turn rotation, applied to puzzle-space coordinates. Two groups fit together exactly when their transforms match, so snapping is a cheap comparison (same rotation, translations within tolerance, at least one grid-adjacent pair). The board is a fixed transform, so "placed on the board" works the same way.
- Pieces that snap onto the board are **locked**. Little hands can't knock finished parts out of place, and the board stays put when you pan over it.
- Snap tolerance is a fraction of a piece's size, from about 42% at 6 pieces down to about 20% at 300.
- The win counts when every piece is joined into one group, even off the board or rotated. The finished puzzle then glides onto the board.
- Grid choice balances "close to the target count" against "pieces close to square", so actual counts vary a little by picture (300 comes out between 289 and 300 for the starter pictures). The setup screen shows the real count.
- Cuts use smooth cubic Bézier tabs with per-edge random tab position, size, neck and corner wobble from a seeded PRNG. Saves store only the seed and grid, and geometry is regenerated.

**Rendering and performance**

- All pieces are drawn by a single `THREE.BatchedMesh`: one draw call for every piece, one shared texture and material. A shader tweak paints the picture on top faces and cardboard on the sides. A 300-piece puzzle renders in 3 to 4 draw calls.
- Render on demand: frames are drawn only while something moves. When idle, zero frames are rendered.
- Shadows: resting pieces cast real shadows from one key light into a 2048 shadow map that only re-renders when resting pieces move. A lifted piece gets a soft blob shadow instead, so dragging never re-renders the shadow map.
- Picking is math in `core/` (point-in-outline against the top-most groups), not raycasts against meshes.
- Overlapping loose pieces are stacked by computed "levels" so they sit on top of each other instead of intersecting.
- Device pixel ratio is capped at 2; pictures are at most 2048 px; everything is disposed when you leave a puzzle. A lost WebGL context is rebuilt from the current state, and a device without WebGL 2 gets a friendly message.

**Play and UX**

- Home shows Continue cards, "My pictures" and the catalog on one page, so a first-time player needs three taps: dismiss the install sheet, pick a picture, pick a size. The install sheet doesn't block the page, so it can even be skipped.
- Tapping a difficulty card starts immediately. If a puzzle of that size is in progress, the card shows its progress and resumes it. "Start over" (with confirmation) lives in the pause menu, away from small hands.
- One save per picture and difficulty. Finished puzzles are removed from Continue, and the picture gets a star.
- Best times are kept per picture, grid size and rotation mode.
- The timer setting has Auto (hidden at 24 pieces or fewer), Show and Hide.
- Rotation mode is a setup toggle (off by default). Tap rotates; on desktop R and right-click also rotate, and Shift+R turns the other way.
- Keyboard on the play screen: arrow keys pan, + and − zoom, F fits, R rotates the piece under the mouse.
- Saving is debounced (300 ms) after drops and snaps. On `pagehide` or when the app is hidden, a synchronous copy also goes to `localStorage` and is folded back into IndexedDB on the next start, because an IndexedDB write during unload isn't guaranteed to finish (notably on iOS).
- Corrupt or unknown-version saves are dropped quietly. Saves for catalog pictures that were removed (or changed shape) are deleted at startup.
- User photos: decoded with EXIF orientation, optionally cropped (free, square, 4:3, 3:4), downscaled to 2048 px and stored as WebP (JPEG where the browser can't encode WebP, such as Safari), plus a 400 px thumbnail.
- Colors meet WCAG AA contrast for text; every control is a native button with a label, menus are keyboard accessible, and touch targets are at least 44 px.

**Tooling**

- TypeScript is pinned to 6.0.x because `typescript-eslint` doesn't support TypeScript 7 yet.
- Playwright isn't a project dependency. The end-to-end checks were run with a throwaway script outside the repo.

## Privacy

The game makes no network requests other than for its own static files. There are no accounts, analytics or ads. Photos you add are processed in the browser and stored in this browser's IndexedDB. Settings → Clear all data deletes everything the game stored.
