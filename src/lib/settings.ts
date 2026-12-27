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
  focusShortcut: boolean;
  mascot: boolean;
  conventional: boolean;
  metric: boolean;
};

export const defaults: Settings = {
  design: defaultDesign.id, layout: defaultDesign.layout, display: defaultDesign.display,
  keepLayout: false, reference: true,
  mode: 'classic', zone: 'local', palette: 'terracotta', appearance: 'light',
  motion: 'smooth', sound: false, focusShortcut: true, mascot: true, conventional: true, metric: true
};

const legacyKey = 'd10.settings.v1';
const prefix = 'd10.settings.v2.';

export function designChanges(id: DesignId, keepLayout = false): Partial<Settings> {
  if (keepLayout) return { design: id };
  const { layout, display } = designFor(id);
  return { design: id, layout, display };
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

function readValue(key: string): unknown {
  const value = localStorage.getItem(key);
  if (value == null) return undefined;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

function validate(raw: Record<string, unknown>): Settings {
  const result = { ...defaults };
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
  for (const name of ['sound', 'focusShortcut', 'mascot', 'conventional', 'metric', 'keepLayout', 'reference'] as const) {
    if (typeof raw[name] === 'boolean') result[name] = raw[name];
  }
  // The first release used one switch for both the readout and the dial ring.
  if (raw.reference === undefined) result.reference = result.conventional;
  return result;
}

export function loadSettings(): Settings {
  try {
    // Keep the original snapshot as a fallback for upgrades. Resolve its old
    // design and ring defaults before applying independent edits.
    const legacy = readValue(legacyKey);
    const base = legacy && typeof legacy === 'object' ? validate(legacy as Record<string, unknown>) : defaults;
    const fields: Record<string, unknown> = { ...base };
    for (const name of Object.keys(defaults)) {
      const value = readValue(prefix + name);
      if (typeof value === typeof fields[name]) fields[name] = value;
    }
    return validate(fields);
  } catch {
    return { ...defaults };
  }
}

export function saveSettings(changes: Partial<Settings>): boolean {
  try {
    // Separate keys prevent simultaneous edits in different tabs from
    // overwriting unrelated preferences, even before storage events arrive.
    for (const [name, value] of Object.entries(changes)) {
      localStorage.setItem(prefix + name, JSON.stringify(value));
    }
    return true;
  } catch {
    return false;
  }
}

export function createSettingsSync(apply: (changes: Partial<Settings>) => void) {
  let sessionOnly = false;

  function refresh(event?: StorageEvent) {
    if (sessionOnly) return;
    if (event?.key != null && event.key !== legacyKey && !event.key.startsWith(prefix)) return;
    // A queued storage event can be older than a write in another tab.
    apply(loadSettings());
  }

  function change(changes: Partial<Settings>) {
    if (!sessionOnly && !saveSettings(changes)) sessionOnly = true;
    apply(sessionOnly ? changes : loadSettings());
  }

  return { change, refresh };
}
