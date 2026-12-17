export const n0 = (x: number) => Math.round(x).toLocaleString('en-US');
export const pct = (x: number, digits = 0) => `${(x * 100).toFixed(digits)}%`;
export const secs = (x: number) => (Number.isFinite(x) ? `${x.toFixed(2)} s` : 'never');
export const plural = (n: number, word: string) => `${n0(n)} ${word}${n === 1 ? '' : 's'}`;
export const listText = (words: string[]) => (words.length < 2 ? (words[0] ?? '') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);

const SHORT: Record<string, string> = { '3036': 'LDR', '3033': 'Mortal', '3153': 'BotRK', '3031': 'IE', raw: 'Raw AD', none: 'Nothing' };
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
const FIXED: Record<string, number> = { '3036': 1, '3033': 2, '3153': 3, raw: 4 };
export const DASHES = ['none', 'none', '8 4', '2 3', '12 4 2 4', '6 3', '10 3 2 3 2 3', '4 4', '14 3', '1 2', '5 2 1 2'];

export function looks(keys: string[]): Record<string, Look> {
  let next = 5;
  const out: Record<string, Look> = { none: { color: 'var(--muted)', dash: '3 5' } };
  for (const k of keys) {
    const slot = FIXED[k] ?? next++;
    out[k] = { color: `var(--s${Math.min(slot, 8)})`, dash: DASHES[slot] ?? 'none' };
  }
  return out;
}

/** Round axis values from 0 up to `max`. */
export function niceTicks(max: number, count = 5): number[] {
  if (!(max > 0)) return [0];
  const raw = max / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((m) => m >= raw * 0.999) ?? raw;
  return Array.from({ length: Math.floor(max / step + 1e-9) + 1 }, (_, i) => i * step);
}
