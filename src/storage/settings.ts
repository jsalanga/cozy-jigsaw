import { kvTable } from './db';

export type TriState = 'auto' | 'on' | 'off';

export interface Settings {
  sound: boolean;
  haptics: boolean;
  /** auto = follow the system's reduced-motion preference. */
  reducedMotion: TriState;
  /** auto = hidden for 6-24 pieces, shown above. */
  timer: TriState;
  rotation: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  sound: true,
  haptics: true,
  reducedMotion: 'auto',
  timer: 'auto',
  rotation: false,
};

const tri = (v: unknown, d: TriState): TriState =>
  v === 'auto' || v === 'on' || v === 'off' ? v : d;

export async function loadSettings(): Promise<Settings> {
  const raw = (await kvTable.get('settings')) as Partial<Settings> | undefined;
  const s = raw && typeof raw === 'object' ? raw : {};
  return {
    sound: typeof s.sound === 'boolean' ? s.sound : DEFAULT_SETTINGS.sound,
    haptics: typeof s.haptics === 'boolean' ? s.haptics : DEFAULT_SETTINGS.haptics,
    reducedMotion: tri(s.reducedMotion, 'auto'),
    timer: tri(s.timer, 'auto'),
    rotation: typeof s.rotation === 'boolean' ? s.rotation : false,
  };
}

export const saveSettings = (s: Settings): Promise<void> => kvTable.set('settings', { ...s });

export function systemReducedMotion(): boolean {
  return (
    typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export const isReducedMotion = (s: Settings): boolean =>
  s.reducedMotion === 'on' || (s.reducedMotion === 'auto' && systemReducedMotion());

export const isTimerVisible = (s: Settings, target: number): boolean =>
  s.timer === 'on' || (s.timer === 'auto' && target > 24);

/** Small one-off flags (install sheet dismissed, hint seen...). */
export async function getFlag(name: string): Promise<boolean> {
  return (await kvTable.get(`flag:${name}`)) === true;
}
export const setFlag = (name: string, v = true): Promise<void> => kvTable.set(`flag:${name}`, v);
