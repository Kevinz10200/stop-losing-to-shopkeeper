import type { Snapshot } from '../data/schema';
import { pct } from '../components/format';
import { LEVEL, naturalArmor, passiveShare, penetrate, penetration } from './model';

/** Numbers a letter can use in its text as <Fact name="…" />. Read from the letter's patch, never typed. */
export const FACTS = {
  patch: (s: Snapshot) => s.meta.patch,
  ldrPen: (s: Snapshot) => pct(penetration(s)),
  botrkRanged: (s: Snapshot) => pct(passiveShare(s).ranged),
  botrkMelee: (s: Snapshot) => pct(passiveShare(s).melee),
  rangedPenalty: (s: Snapshot) => pct(1 - passiveShare(s).ranged / passiveShare(s).melee),
  luxLevel1: (s: Snapshot) => naturalArmor(s, 'Lux', 1).toFixed(0),
  luxLevel18: (s: Snapshot) => naturalArmor(s, 'Lux', LEVEL).toFixed(0),
  luxPenGain: (s: Snapshot) => pct(penetrate(naturalArmor(s, 'Lux', LEVEL), penetration(s)).gain),
} satisfies Record<string, (s: Snapshot) => string>;

export type FactName = keyof typeof FACTS;
