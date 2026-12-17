import { assertSnapshot } from './schema';
import type { PatchIndex, Snapshot } from './schema';

async function get<T>(path: string): Promise<T> {
  const r = await fetch(`${import.meta.env.BASE_URL}data/${path}`);
  if (!r.ok) throw new Error(`Could not load ${path} (HTTP ${r.status})`);
  return (await r.json()) as T;
}

export const loadIndex = () => get<PatchIndex>('index.json');

export async function loadSnapshot(patch: string): Promise<Snapshot> {
  const [meta, rules, champions, items] = await Promise.all([
    get<Snapshot['meta']>(`${patch}/meta.json`),
    get<Snapshot['rules']>(`${patch}/rules.json`),
    get<Snapshot['champions']>(`${patch}/champions.json`),
    get<Snapshot['items']>(`${patch}/items.json`),
  ]);
  const snapshot = { meta, rules, champions, items };
  assertSnapshot(snapshot);
  return snapshot;
}
