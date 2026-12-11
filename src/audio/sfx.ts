/**
 * Synthesised sound effects (Web Audio). Nothing is downloaded; every sound is a few
 * oscillators and filtered noise. Audio unlocks on the first user gesture.
 */
type Voice = 'pick' | 'drop' | 'snap' | 'rotate' | 'place' | 'win' | 'tap';

class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  muted = false;

  /** Call from a user gesture handler. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.ctx.destination);
      const len = Math.floor(this.ctx.sampleRate * 0.4);
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch {
      this.ctx = null;
    }
  }

  suspend(): void {
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
  }

  resume(): void {
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private tone(
    freq: number,
    start: number,
    dur: number,
    type: OscillatorType,
    gain: number,
    slideTo?: number,
  ): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g).connect(this.master!);
    o.start(start);
    o.stop(start + dur + 0.02);
  }

  private tick(start: number, dur: number, freq: number, gain: number, q = 1.5): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(f).connect(g).connect(this.master!);
    src.start(start, Math.random() * 0.2, dur + 0.02);
  }

  play(v: Voice): void {
    if (this.muted || !this.ctx || !this.master || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + 0.005;
    switch (v) {
      case 'pick':
        this.tick(t, 0.06, 2400, 0.25);
        this.tone(520, t, 0.08, 'sine', 0.06, 680);
        break;
      case 'drop':
        this.tick(t, 0.08, 900, 0.35, 0.9);
        this.tone(220, t, 0.09, 'sine', 0.08, 160);
        break;
      case 'snap':
        this.tick(t, 0.035, 3200, 0.6, 2.5);
        this.tick(t + 0.03, 0.05, 1800, 0.4, 2);
        this.tone(880, t + 0.02, 0.12, 'triangle', 0.08);
        break;
      case 'place':
        this.tick(t, 0.04, 2600, 0.5, 2);
        this.tone(660, t + 0.02, 0.1, 'triangle', 0.07);
        this.tone(990, t + 0.08, 0.14, 'triangle', 0.06);
        break;
      case 'rotate':
        this.tick(t, 0.09, 1500, 0.22, 0.7);
        this.tone(400, t, 0.1, 'sine', 0.04, 560);
        break;
      case 'tap':
        this.tone(700, t, 0.05, 'sine', 0.05);
        break;
      case 'win': {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((f, i) => this.tone(f, t + i * 0.12, 0.3, 'triangle', 0.12));
        [523.25, 659.25, 783.99, 1046.5].forEach((f) =>
          this.tone(f, t + 0.55, 0.9, 'triangle', 0.07),
        );
        this.tone(1318.5, t + 0.55, 0.9, 'sine', 0.05);
        for (let i = 0; i < 10; i++)
          this.tick(t + 0.55 + i * 0.05, 0.05, 4000 + Math.random() * 2000, 0.08, 3);
        break;
      }
    }
  }
}

export const sfx = new Sfx();

let hapticsOn = true;
export const setHaptics = (on: boolean): void => {
  hapticsOn = on;
};
export function buzz(ms: number | number[] = 12): void {
  if (!hapticsOn) return;
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* not supported */
  }
}
