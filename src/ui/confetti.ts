/** A short burst of falling confetti on a 2D overlay canvas. */
export function confetti(host: HTMLElement, durationMs = 3200): () => void {
  const c = document.createElement('canvas');
  c.className = 'confetti';
  c.setAttribute('aria-hidden', 'true');
  host.appendChild(c);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const resize = () => {
    c.width = host.clientWidth * dpr;
    c.height = host.clientHeight * dpr;
  };
  resize();
  const g = c.getContext('2d')!;
  const colors = ['#ff6f61', '#ffd166', '#06d6a0', '#4fc3f7', '#9b5de5', '#ff9a3c', '#ffffff'];
  const W = () => c.width,
    H = () => c.height;
  const parts = Array.from({ length: 160 }, () => ({
    x: Math.random() * W(),
    y: -Math.random() * H() * 0.6,
    vx: (Math.random() - 0.5) * 2.2 * dpr,
    vy: (2 + Math.random() * 3) * dpr,
    r: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.3,
    s: (6 + Math.random() * 7) * dpr,
    c: colors[Math.floor(Math.random() * colors.length)]!,
    wob: Math.random() * 10,
  }));
  const start = performance.now();
  let raf = 0;
  const tick = (now: number) => {
    const t = now - start;
    g.clearRect(0, 0, W(), H());
    const fade = t > durationMs - 600 ? Math.max(0, (durationMs - t) / 600) : 1;
    g.globalAlpha = fade;
    for (const p of parts) {
      p.wob += 0.08;
      p.x += p.vx + Math.sin(p.wob) * 0.8 * dpr;
      p.y += p.vy;
      p.r += p.vr;
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.r);
      g.fillStyle = p.c;
      g.fillRect(-p.s / 2, -p.s / 4, p.s, (p.s / 2) * Math.abs(Math.cos(p.wob)));
      g.restore();
    }
    if (t < durationMs) raf = requestAnimationFrame(tick);
    else c.remove();
  };
  raf = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(raf);
    c.remove();
  };
}
