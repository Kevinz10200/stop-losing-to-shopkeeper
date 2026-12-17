import type { Snapshot } from './schema';

export const MODES = ['mayhem', 'rift'] as const;
export type Mode = (typeof MODES)[number];
export const MODE_NAME: Record<Mode, string> = { mayhem: 'ARAM: Mayhem', rift: "Summoner's Rift" };

const cache = new WeakMap<Snapshot, Snapshot>();

/** The patch as one mode plays it. Stored values are Summoner's Rift, with Mayhem's differences next to them. */
export function forMode(snap: Snapshot, mode: Mode): Snapshot {
  if (mode === 'rift') return snap;
  let out = cache.get(snap);
  if (!out) {
    out = { ...snap, items: snap.items.filter((i) => !i.mayhem?.notSold).map((i) => (i.mayhem?.passives ? { ...i, passives: i.mayhem.passives } : i)) };
    cache.set(snap, out);
  }
  return out;
}
