import type { TimeMode } from './time';

export type Settings = {
  mode: TimeMode;
  zone: string;
  palette: 'terracotta' | 'forest' | 'blue';
  appearance: 'light' | 'dark' | 'system';
  motion: 'smooth' | 'stepped';
  sound: boolean;
  mascot: boolean;
  conventional: boolean;
  metric: boolean;
};

export const defaults: Settings = {
  mode: 'classic', zone: 'local', palette: 'terracotta', appearance: 'light',
  motion: 'smooth', sound: false, mascot: true, conventional: true, metric: true
};

const key = 'd10.settings.v1';

function validZone(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (value === 'local') return true;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function loadSettings(): Settings {
  const result = { ...defaults };
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(localStorage.getItem(key) ?? '{}');
  } catch {
    return result;
  }
  if (!raw || typeof raw !== 'object') return result;

  if (validZone(raw.zone)) result.zone = raw.zone;
  if (raw.mode === 'classic' || raw.mode === 'civil') result.mode = raw.mode;
  if (raw.motion === 'smooth' || raw.motion === 'stepped') result.motion = raw.motion;
  if (raw.palette === 'terracotta' || raw.palette === 'forest' || raw.palette === 'blue') {
    result.palette = raw.palette;
  }
  if (raw.appearance === 'light' || raw.appearance === 'dark' || raw.appearance === 'system') {
    result.appearance = raw.appearance;
  }
  for (const name of ['sound', 'mascot', 'conventional', 'metric'] as const) {
    if (typeof raw[name] === 'boolean') result[name] = raw[name];
  }
  return result;
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(key, JSON.stringify(settings));
  } catch {
    // Keep using the current session's settings when storage is unavailable.
  }
}
