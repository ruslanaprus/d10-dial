import type { TimeMode } from './time';

export type Settings = {
  mode: TimeMode; zone: string; palette: 'terracotta' | 'forest' | 'blue';
  appearance: 'light' | 'dark' | 'system'; motion: 'smooth' | 'stepped';
  sound: boolean; mascot: boolean; conventional: boolean; metric: boolean;
};
export const defaults: Settings = {
  mode: 'classic', zone: 'local', palette: 'terracotta', appearance: 'light',
  motion: 'smooth', sound: false, mascot: true, conventional: true, metric: true
};
const key = 'd10.settings.v1';

export function loadSettings(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, unknown>;
    const result = { ...defaults };
    const choices = {
      mode: ['classic', 'civil'], palette: ['terracotta', 'forest', 'blue'],
      appearance: ['light', 'dark', 'system'], motion: ['smooth', 'stepped']
    };
    for (const [name, values] of Object.entries(choices)) {
      if (values.includes(String(raw[name]))) Object.assign(result, { [name]: raw[name] });
    }
    for (const name of ['sound', 'mascot', 'conventional', 'metric'] as const) {
      if (typeof raw[name] === 'boolean') result[name] = raw[name];
    }
    if (typeof raw.zone === 'string') {
      if (raw.zone === 'local') result.zone = 'local';
      else {
        new Intl.DateTimeFormat('en', { timeZone: raw.zone });
        result.zone = raw.zone;
      }
    }
    return result;
  } catch { return { ...defaults }; }
}

export function saveSettings(settings: Settings): void {
  try { localStorage.setItem(key, JSON.stringify(settings)); } catch { /* Session-only if storage is unavailable. */ }
}
