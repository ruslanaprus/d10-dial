import { afterEach, expect, it, vi } from 'vitest';
import { defaults, loadSettings, saveSettings, selectDesign } from './settings';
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
  expect(selectDesign(starting, design.id)).toEqual({
    ...starting, design: design.id, layout: design.layout, display: design.display
  });
});

it('can retain or reset the current view independently of the design', () => {
  const settings = { ...defaults, keepLayout: true, layout: 'right', display: 'dial' } as const;
  const retained = selectDesign(settings, '10');
  expect(retained).toEqual({ ...settings, design: '10' });
  expect(selectDesign(retained, '10', false)).toEqual({ ...retained, layout: 'centre', display: 'digital' });
  expect(settings).toMatchObject({ design: '03', layout: 'right', display: 'dial' });
});

it('saves the design, arrangement and preferences independently', () => {
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key),
    setItem: (key: string, value: string) => storage.set(key, value)
  });
  const settings = { ...selectDesign(defaults, '09'), keepLayout: true, reference: false, conventional: true };
  saveSettings(settings);
  expect(loadSettings()).toEqual(settings);
});
