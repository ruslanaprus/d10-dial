export type TimeMode = 'classic' | 'civil';
export type DayBounds = { start: number; end: number; duration: number };
type CalendarDay = DayBounds & { zone: string; dateLabel: string; shortDate: string };
export type ClockSnapshot = {
  timestamp: number;
  elapsedMs: number;
  fraction: number;
  decimalSecond: number;
  hour: number;
  minute: number;
  second: number;
  conventional: string;
  kiloseconds: number;
  day: CalendarDay;
  decimalSecondMs: number;
  nextUpdateMs: number;
  dateLabel: string;
};

const DAY = 86_400_000;
let cachedDay: CalendarDay | undefined;
let cachedFormatter: { zone: string; formatter: Intl.DateTimeFormat } | undefined;

export function resolveZone(zone = 'local'): string {
  return zone === 'local' ? Intl.DateTimeFormat().resolvedOptions().timeZone : zone;
}

function parts(timestamp: number, zone: string) {
  if (cachedFormatter?.zone !== zone) {
    const formatter = new Intl.DateTimeFormat('en-GB-u-ca-iso8601-nu-latn', {
      timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
    });
    cachedFormatter = { zone, formatter };
  }
  const values = cachedFormatter.formatter.formatToParts(timestamp);
  const p = Object.fromEntries(values.map(part => [part.type, part.value]));
  return {
    key: Number(p.year) * 10_000 + Number(p.month) * 100 + Number(p.day),
    hour: Number(p.hour), minute: Number(p.minute), second: Number(p.second)
  };
}

/** Find actual instants bracketing this date, including missing/repeated midnight. */
export function getDayBounds(timestamp: number, zone = 'local'): CalendarDay {
  if (!Number.isFinite(timestamp) || !Number.isFinite(new Date(timestamp).getTime())) {
    throw new RangeError('Expected a valid timestamp');
  }
  zone = resolveZone(zone);
  if (cachedDay?.zone === zone && timestamp >= cachedDay.start && timestamp < cachedDay.end) return cachedDay;
  const key = parts(timestamp, zone).key;
  const boundary = (end: boolean) => {
    let lo = Math.floor(timestamp - 2 * DAY);
    let hi = Math.ceil(timestamp + 2 * DAY);
    while (lo < hi) {
      const mid = lo + Math.floor((hi - lo) / 2);
      const date = parts(mid, zone).key;
      if (end ? date <= key : date < key) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  const start = boundary(false);
  const end = boundary(true);
  const dateLabel = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  }).format(timestamp);
  const shortDate = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
  }).format(timestamp);
  cachedDay = { start, end, duration: end - start, zone, dateLabel, shortDate };
  return cachedDay;
}

export function snapshot(timestamp: number, mode: TimeMode = 'classic', zone = 'local'): ClockSnapshot {
  const resolved = resolveZone(zone);
  const day = getDayBounds(timestamp, resolved);
  const p = parts(timestamp, resolved);
  const milliseconds = ((timestamp % 1000) + 1000) % 1000;
  const elapsed = mode === 'civil' ? timestamp - day.start :
    ((p.hour * 60 + p.minute) * 60 + p.second) * 1000 + milliseconds;
  const duration = mode === 'civil' ? day.duration : DAY;
  // Divide by the unit duration directly, avoiding boundary rounding from fraction * 100000.
  const decimalSecondMs = duration / 100_000;
  const total = elapsed / decimalSecondMs;
  const decimalSecond = Math.min(99_999, Math.max(0, Math.floor(total)));
  return {
    timestamp,
    elapsedMs: elapsed,
    fraction: Math.min(1, Math.max(0, elapsed / duration)),
    decimalSecond,
    hour: Math.floor(decimalSecond / 10_000),
    minute: Math.floor(decimalSecond / 100) % 100, second: decimalSecond % 100,
    conventional: [p.hour, p.minute, p.second].map(pad).join(':'),
    kiloseconds: (timestamp - day.start) / 1_000_000, day, decimalSecondMs,
    // Wake at the next decimal boundary, conventional second, or civil date boundary.
    // Recompute from wall time on every callback; no elapsed tick counters.
    nextUpdateMs: Math.max(1, Math.min(
      (decimalSecond + 1) * decimalSecondMs - elapsed,
      1000 - milliseconds, day.end - timestamp
    )),
    dateLabel: day.dateLabel
  };
}

export function pad(value: number): string { return String(value).padStart(2, '0'); }

export function decimalTime({ hour, minute, second }: ClockSnapshot): string {
  return `${hour}:${pad(minute)}:${pad(second)}`;
}

export function dayPercent(decimalSecond: number): string {
  // One tenth of a percent is 100 completed decimal seconds.
  return (Math.floor(decimalSecond / 100) / 10).toFixed(1) + '%';
}

export function displayZone(zone: string): string {
  return zone.replace(/^Europe\/Kiev$/, 'Europe/Kyiv').replaceAll('_', ' ');
}
