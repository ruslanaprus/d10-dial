import { describe, expect, it } from 'vitest';
import { dayPercent, decimalTime, displayZone, getDayBounds, snapshot } from './time';

const at = (iso: string) => Date.parse(iso);

describe('decimal time and boundary precision', () => {
  it('starts at 0:00:00 and reaches exactly 5:00:00 at noon', () => {
    expect(snapshot(at('2026-01-01T00:00:00Z'), 'classic', 'UTC').decimalSecond).toBe(0);
    const noon = snapshot(at('2026-01-01T12:00:00Z'), 'classic', 'UTC');
    expect([noon.hour, noon.minute, noon.second]).toEqual([5, 0, 0]);
    expect(noon.fraction).toBe(.5);
  });
  it('changes at 864 ms, not at a rounded conventional second', () => {
    const midnight = at('2026-01-01T00:00:00Z');
    expect(snapshot(midnight + 863, 'classic', 'UTC').decimalSecond).toBe(0);
    expect(snapshot(midnight + 864, 'classic', 'UTC').decimalSecond).toBe(1);
    expect(snapshot(midnight + 1727, 'classic', 'UTC').decimalSecond).toBe(1);
    expect(snapshot(midnight + 1728, 'classic', 'UTC').decimalSecond).toBe(2);
  });
  it('does not round a representable boundary down', () => {
    const midnight = at('2026-01-01T00:00:00Z');
    for (let second = 0; second < 100_000; second += 125) {
      expect(snapshot(midnight + second * 864, 'classic', 'UTC').decimalSecond).toBe(second);
    }
  });
  it('ends at 9:99:99, then resets at the actual next midnight', () => {
    const end = at('2026-01-02T00:00:00Z');
    const last = snapshot(end - 1, 'civil', 'UTC');
    expect([last.hour, last.minute, last.second]).toEqual([9, 99, 99]);
    expect(snapshot(end, 'civil', 'UTC').decimalSecond).toBe(0);
    expect(last.nextUpdateMs).toBe(1);
  });
  it('calculates from wall time independently of previous updates', () => {
    const noon = at('2026-01-01T12:00:00Z');
    const first = snapshot(noon, 'classic', 'UTC');
    snapshot(noon + 4_321_000, 'classic', 'Asia/Tokyo');
    expect(snapshot(noon, 'classic', 'UTC')).toEqual(first);
  });
  it('refreshes the cached date at midnight and when changing zones', () => {
    const instant = at('2026-01-01T14:59:59.999Z');
    const tokyo = snapshot(instant, 'classic', 'Asia/Tokyo');
    expect(tokyo.dateLabel).toBe('Thursday, 1 January 2026');
    expect(snapshot(instant + 1, 'classic', 'Asia/Tokyo').dateLabel).toBe('Friday, 2 January 2026');
    expect(snapshot(instant + 1, 'classic', 'UTC').dateLabel).toBe(tokyo.dateLabel);
  });
  it('schedules the nearest actual boundary', () => {
    const value = snapshot(at('2026-01-01T00:00:00.865Z'), 'classic', 'UTC');
    expect(value.nextUpdateMs).toBe(135); // Conventional time changes before the next decimal second.
    expect(value.decimalSecondMs).toBe(864);
  });
  it('rejects invalid timestamps and invalid timezones', () => {
    for (const timestamp of [NaN, Infinity, 1e20]) expect(() => snapshot(timestamp)).toThrow(RangeError);
    expect(() => snapshot(Date.now(), 'civil', 'Not/AZone')).toThrow(RangeError);
  });
});

describe('civil day handling in IANA zones', () => {
  it.each([
    ['2026-03-08T16:00:00Z', 'America/New_York', 23],
    ['2026-11-01T16:00:00Z', 'America/New_York', 25],
    ['2026-03-29T12:00:00Z', 'Europe/Kyiv', 23],
    ['2026-10-25T12:00:00Z', 'Europe/Kyiv', 25],
    ['2026-10-04T04:00:00Z', 'Australia/Lord_Howe', 23.5],
    ['2026-04-05T04:00:00Z', 'Australia/Lord_Howe', 24.5],
    ['2026-01-01T12:00:00Z', 'Asia/Kathmandu', 24]
  ])('finds day duration at %s in %s', (iso, zone, hours) => {
    const day = getDayBounds(at(iso), zone);
    expect(day.duration).toBe(Number(hours) * 3_600_000);
    expect(day.start).toBeLessThanOrEqual(at(iso));
    expect(day.end).toBeGreaterThan(at(iso));
    expect(snapshot(day.start, 'civil', zone).decimalSecond).toBe(0);
    expect(snapshot(day.end - 1, 'civil', zone).decimalSecond).toBe(99_999);
  });
  it('distinguishes classic wall time from actual spring-forward day progress', () => {
    const instant = at('2026-03-08T16:30:00Z'); // 12:30 local; 11.5 real hours elapsed.
    const civil = snapshot(instant, 'civil', 'America/New_York');
    expect(civil.fraction).toBe(.5);
    expect(civil.decimalSecond).toBe(50_000);
    expect(civil.decimalSecondMs).toBe(828);
    expect(snapshot(instant, 'classic', 'America/New_York').decimalSecond).toBe(52_083);
  });
  it('remains monotonic through the repeated hour in civil mode', () => {
    const before = at('2026-11-01T05:59:59Z');
    const after = before + 1000;
    const first = snapshot(before, 'civil', 'America/New_York');
    const second = snapshot(after, 'civil', 'America/New_York');
    expect(second.fraction).toBeGreaterThan(first.fraction);
    expect(second.kiloseconds - first.kiloseconds).toBeCloseTo(.001);
    expect(second.conventional).toBe('01:00:00');
    expect(snapshot(after, 'classic', 'America/New_York').fraction).toBeLessThan(snapshot(before, 'classic', 'America/New_York').fraction);
  });
  it('uses elapsed SI kiloseconds across a DST gap and repeat', () => {
    expect(snapshot(at('2026-03-08T07:30:00Z'), 'civil', 'America/New_York').kiloseconds).toBe(9);
    expect(snapshot(at('2026-11-01T07:30:00Z'), 'civil', 'America/New_York').kiloseconds).toBe(12.6);
  });
  it('handles a non-integer-hour offset', () => {
    const instant = at('2026-01-01T06:15:00Z');
    expect(snapshot(instant, 'classic', 'Asia/Kathmandu').conventional).toBe('12:00:00');
    expect(snapshot(instant, 'classic', 'Asia/Kathmandu').decimalSecond).toBe(50_000);
  });
  it('handles a missing midnight in São Paulo', () => {
    const day = getDayBounds(at('2018-11-04T12:00:00Z'), 'America/Sao_Paulo');
    expect(new Date(day.start).toISOString()).toBe('2018-11-04T03:00:00.000Z');
    expect(day.duration).toBe(23 * 3_600_000);
    expect(snapshot(day.start, 'civil', 'America/Sao_Paulo').decimalSecond).toBe(0);
    expect(snapshot(day.start, 'classic', 'America/Sao_Paulo').conventional).toBe('01:00:00');
  });
  it('moves across the skipped date in Apia without inventing a 48-hour day', () => {
    const before = getDayBounds(at('2011-12-29T20:00:00Z'), 'Pacific/Apia');
    const after = getDayBounds(at('2011-12-30T20:00:00Z'), 'Pacific/Apia');
    expect(before.duration).toBe(86_400_000);
    expect(after.duration).toBe(86_400_000);
    expect(before.end).toBe(after.start);
  });
});

describe('clock labels', () => {
  it.each([
    [0, '0:00:00', '0.0%'],
    [864, '0:00:01', '0.0%'],
    [62_845 * 864, '6:28:45', '62.8%'],
    [69_999 * 864, '6:99:99', '69.9%'],
    [70_000 * 864, '7:00:00', '70.0%'],
    [86_399_999, '9:99:99', '99.9%'],
    [86_400_000, '0:00:00', '0.0%']
  ])('formats decimal time and completed day percentage at +%d ms', (ms, time, percent) => {
    const current = snapshot(at('2026-01-01T00:00:00Z') + ms, 'classic', 'UTC');
    expect(decimalTime(current)).toBe(time);
    expect(dayPercent(current.decimalSecond)).toBe(percent);
  });

  it('formats timezone names and the date on both sides of midnight', () => {
    expect(displayZone('Europe/Kiev')).toBe('Europe/Kyiv');
    expect(displayZone('America/New_York')).toBe('America/New York');
    const now = at('2026-01-01T15:00:00Z');
    expect(snapshot(now, 'classic', 'Asia/Tokyo').day.shortDate).toBe('Fri, 2 Jan 2026');
    expect(snapshot(now, 'classic', 'UTC').day.shortDate).toBe('Thu, 1 Jan 2026');
  });
});
