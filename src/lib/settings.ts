import type { TimeMode } from './time';
import { defaultDesign, designFor, displays, layouts, type DesignId, type Display, type Layout } from './designs';

export type Settings = {
  design: DesignId;
  layout: Layout;
  display: Display;
  keepLayout: boolean;
  reference: boolean;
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
  design: defaultDesign.id, layout: defaultDesign.layout, display: defaultDesign.display,
  keepLayout: false, reference: true,
  mode: 'classic', zone: 'local', palette: 'terracotta', appearance: 'light',
  motion: 'smooth', sound: false, mascot: true, conventional: true, metric: true
};

const key = 'd10.settings.v1';

export function selectDesign(settings: Settings, id: DesignId, keepLayout = settings.keepLayout): Settings {
  const { layout, display } = keepLayout ? settings : designFor(id);
  return { ...settings, design: id, layout, display };
}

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

  const design = designFor(raw.design);
  result.design = design.id;
  result.layout = layouts.find(l => l.id === raw.layout)?.id ?? design.layout;
  result.display = displays.find(d => d.id === raw.display)?.id ?? design.display;
  if (validZone(raw.zone)) result.zone = raw.zone;
  if (raw.mode === 'classic' || raw.mode === 'civil') result.mode = raw.mode;
  if (raw.motion === 'smooth' || raw.motion === 'stepped') result.motion = raw.motion;
  if (raw.palette === 'terracotta' || raw.palette === 'forest' || raw.palette === 'blue') {
    result.palette = raw.palette;
  }
  if (raw.appearance === 'light' || raw.appearance === 'dark' || raw.appearance === 'system') {
    result.appearance = raw.appearance;
  }
  for (const name of ['sound', 'mascot', 'conventional', 'metric', 'keepLayout', 'reference'] as const) {
    if (typeof raw[name] === 'boolean') result[name] = raw[name];
  }
  // The first release used one switch for both the readout and the dial ring.
  if (raw.reference === undefined) result.reference = result.conventional;
  return result;
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(key, JSON.stringify(settings));
  } catch {
    // Keep using the current session's settings when storage is unavailable.
  }
}
