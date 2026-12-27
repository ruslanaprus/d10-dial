import { afterEach, expect, it, vi } from 'vitest';
import { defaults, loadSettings, saveSettings } from './settings';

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
