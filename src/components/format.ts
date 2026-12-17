export const n0 = (x: number) => Math.round(x).toLocaleString('en-US');
export const pct = (x: number, digits = 0) => `${(x * 100).toFixed(digits)}%`;
export const secs = (x: number) => (Number.isFinite(x) ? `${x.toFixed(2)} s` : 'never');
export const plural = (n: number, word: string) => `${n0(n)} ${word}${n === 1 ? '' : 's'}`;
export const listText = (words: string[]) => (words.length < 2 ? (words[0] ?? '') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);

const SHORT: Record<string, string> = { '3033': 'Mortal', '3031': 'IE', '3046': 'PD', '3072': 'BT', '6676': 'Collector', '6673': 'Shieldbow', raw: 'Raw AD', none: 'Nothing' };
export const shortName = (key: string, name: string) => SHORT[key] ?? (name.length > 12 ? name.split(' ')[0].replace(/'s$/, '') : name);

export const METRICS = [
  { value: 'ttk', label: 'Time to kill' },
  { value: 'dps', label: 'Sustained DPS' },
  { value: 'hit', label: 'Damage per hit' },
] as const;

/** Fixed look per item, so adding or removing an option never recolors the others. */
export interface Look {
  color: string;
  dash: string;
}
const FIXED: Record<string, number> = { '3036': 1, '3033': 2, '3153': 3, raw: 4, '6672': 5, '3032': 6 };
export const DASHES = ['none', 'none', '8 4', '2 3', '12 4 2 4', '6 3', '10 3 2 3 2 3', '4 4', '14 3'];

export function looks(keys: string[]): Record<string, Look> {
  // Other items take the last two colors, then those of fixed items that are not being compared.
  const taken = new Set(keys.map((k) => FIXED[k]));
  const free = [7, 8, 1, 2, 3, 4, 5, 6].filter((slot) => !taken.has(slot));
  const out: Record<string, Look> = { none: { color: 'var(--muted)', dash: '3 5' } };
  for (const k of keys) {
    const slot = FIXED[k] ?? free.shift() ?? 8;
    out[k] = { color: `var(--s${slot})`, dash: DASHES[slot] ?? 'none' };
  }
  return out;
}

/** The end of a map axis: `smallest` times 1, 2, 4, 10, 20, 40.... A `value` already at an end keeps it, so reloading a picked edge cell never widens the map. */
export function axisEnd(value: number, smallest: number, limit: number): number {
  for (let size = smallest; size < limit; size *= 10) {
    const end = [1, 2, 4].map((m) => m * size).find((e) => e >= value - 0.5);
    if (end) return Math.min(end, limit);
  }
  return limit;
}

/** Round axis values from 0 up to `max`. */
export function niceTicks(max: number, count = 5): number[] {
  if (!(max > 0)) return [0];
  const raw = max / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((m) => m >= raw * 0.999) ?? raw;
  return Array.from({ length: Math.floor(max / step + 1e-9) + 1 }, (_, i) => i * step);
}
