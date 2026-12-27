import { afterEach, expect, it, vi } from 'vitest';
import { createSettingsSync, defaults, designChanges, loadSettings, saveSettings } from './settings';
import { designs } from './designs';

afterEach(() => vi.unstubAllGlobals());

it('preserves valid preferences when other values are corrupted', () => {
  vi.stubGlobal('localStorage', {
    getItem: () => JSON.stringify({
      mode: ['civil'], zone: 'Not/AZone', palette: 'forest', appearance: 'dark',
      sound: 'false', metric: false
    })
  });
  expect(loadSettings()).toEqual({ ...defaults, palette: 'forest', appearance: 'dark', metric: false });
});

it.each(['null', '{', '42'])('falls back to defaults for %s', value => {
  vi.stubGlobal('localStorage', { getItem: () => value });
  expect(loadSettings()).toEqual(defaults);
});

it('keeps working when storage is blocked', () => {
  const blocked = () => { throw new Error('Storage blocked'); };
  vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked });
  expect(loadSettings()).toEqual(defaults);
  expect(() => saveSettings(defaults)).not.toThrow();
});

it('upgrades settings saved before design and ring controls were available', () => {
  const original = { zone: 'Asia/Tokyo', mode: 'civil', conventional: false, mascot: false, motion: 'stepped' };
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(original) });
  expect(loadSettings()).toEqual({ ...defaults, ...original, reference: false });
});

it('recovers invalid view preferences using the selected design’s defaults', () => {
  const raw = { design: '10', layout: 'up', display: [1], keepLayout: 'true', reference: false };
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(raw) });
  expect(loadSettings()).toEqual({ ...defaults, design: '10', layout: 'centre', display: 'digital', reference: false });
  raw.design = '16';
  expect(loadSettings()).toEqual({ ...defaults, reference: false });
});

it.each(designs)('applies the $name preset without changing timekeeping or the cat', design => {
  const starting = { ...defaults, zone: 'Australia/Lord_Howe', mascot: false, reference: false };
  expect({ ...starting, ...designChanges(design.id) }).toEqual({
    ...starting, design: design.id, layout: design.layout, display: design.display
  });
});

it('can retain or reset the current view independently of the design', () => {
  const settings = { ...defaults, keepLayout: true, layout: 'right', display: 'dial' } as const;
  const retained = { ...settings, ...designChanges('10', settings.keepLayout) };
  expect(retained).toEqual({ ...settings, design: '10' });
  expect({ ...retained, ...designChanges('10') }).toEqual({ ...retained, layout: 'centre', display: 'digital' });
  expect(settings).toMatchObject({ design: '03', layout: 'right', display: 'dial' });
});

it('saves the design, arrangement and preferences independently', () => {
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key),
    setItem: (key: string, value: string) => storage.set(key, value)
  });
  const settings = { ...defaults, ...designChanges('09'), keepLayout: true, reference: false, conventional: true };
  saveSettings(settings);
  expect(loadSettings()).toEqual(settings);
});

it('merges stale tab edits without saving on startup or echoing storage events', () => {
  const storage = new Map([['d10.settings.v1', JSON.stringify({ design: '02', zone: 'Asia/Tokyo' })]]);
  const setItem = vi.fn((key: string, value: string) => storage.set(key, value));
  vi.stubGlobal('localStorage', { getItem: (key: string) => storage.get(key), setItem });
  const current = { ...defaults };
  const sync = createSettingsSync(changes => Object.assign(current, changes));
  expect(setItem).not.toHaveBeenCalled();
  sync.change({ display: 'digital' });
  expect(current).toEqual({ ...defaults, design: '02', zone: 'Asia/Tokyo', layout: 'right', display: 'digital' });
  expect(loadSettings()).toEqual(current);
  storage.set('d10.settings.v2.focusShortcut', 'false');
  sync.refresh();
  expect(current.focusShortcut).toBe(false);
  expect(setItem).toHaveBeenCalledTimes(1);
});

it('retains all local edits when storage becomes read-only', () => {
  vi.stubGlobal('localStorage', {
    getItem: () => JSON.stringify(defaults),
    setItem: () => { throw new Error('Storage full'); }
  });
  const current = { ...defaults };
  const sync = createSettingsSync(changes => Object.assign(current, changes));
  sync.change({ zone: 'Asia/Tokyo' });
  sync.change({ display: 'digital' });
  sync.refresh();
  expect(current).toEqual({ ...defaults, zone: 'Asia/Tokyo', display: 'digital' });
});

it('keeps independent edits when an old preference or a single stored field is damaged', () => {
  const storage = new Map([
    ['d10.settings.v1', '{'],
    ['d10.settings.v2.zone', 'invalid'],
    ['d10.settings.v2.mascot', 'false']
  ]);
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key),
    setItem: (key: string, value: string) => storage.set(key, value)
  });
  saveSettings({ conventional: false });
  saveSettings(designChanges('10', true));
  expect(loadSettings()).toEqual({ ...defaults, design: '10', conventional: false, mascot: false });
});
