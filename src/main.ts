import './style.css';
import { App } from './app';
import { setupServiceWorker } from './pwa';

// iOS Safari ignores user-scalable=no; block its pinch-zoom gestures ourselves.
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
}
// Block double-tap zoom on the play screen.
let lastTouch = 0;
document.addEventListener(
  'touchend',
  (e) => {
    const now = Date.now();
    if (now - lastTouch < 320 && document.body.classList.contains('is-playing')) e.preventDefault();
    lastTouch = now;
  },
  { passive: false },
);

const root = document.getElementById('app')!;
const app = new App(root);
(window as unknown as { __app: App }).__app = app;
app.start().catch((err) => {
  console.error(err);
  root.textContent = 'Something went wrong while starting the game. Please reload the page.';
});
setupServiceWorker();
