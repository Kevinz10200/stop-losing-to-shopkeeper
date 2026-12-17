export const SNAPSHOT_SCHEMA = 1;

export interface Champion {
  id: string;
  name: string;
  hp: number;
  hpPerLevel: number;
  armor: number;
  armorPerLevel: number;
  ad: number;
  adPerLevel: number;
  /** Attacks per second at level 1 with no bonuses. */
  attackSpeed: number;
  /** What bonus attack speed is multiplied by. Often differs from attackSpeed. */
  attackSpeedRatio: number;
  /** Percent bonus attack speed per growth unit, e.g. 4 = 4%. */
  attackSpeedPerLevel: number;
  attackRange: number;
  /** Total damage multiplier of a critical strike, e.g. 2 = 200%. */
  critMultiplier: number;
  /** Vayne's W: true damage every nth hit, as a share of maximum health with a minimum. One entry per rank. */
  trueDamageHit?: { every: number; share: number[]; minimum: number[] };
}

/** All percentages in item data are fractions: 0.35 = 35%. */
export interface ItemStats {
  ad: number;
  attackSpeed: number;
  critChance: number;
  critDamage: number;
  armorPen: number;
  lethality: number;
}

export interface ItemPassives {
  /** Physical on-hit damage as a fraction of the target's current health. */
  currentHealthOnHit?: { ranged: number; melee: number };
  /** Bonus damage rising linearly with target bonus health. */
  giantSlayer?: { maxBonus: number; atBonusHealth: number };
  /**
   * Physical damage on every nth attack, rising linearly with missing health up to `maxMultiplier`.
   * `damage` gains `perLevel` at `fromLevel` and at every level after it.
   */
  nthAttack?: { every: number; damage: number; perLevel: number; fromLevel: number; ranged: number; maxMultiplier: number };
  /** Yun Tal: attack speed for `duration` seconds on attacking. Attacks and crits take seconds off the cooldown. */
  flurry?: { attackSpeed: number; duration: number; cooldown: number; perAttack: number; perCrit: number };
  /** Hurricane: each attack also hits up to `count` other enemies for a share of attack damage. Ranged champions only. */
  bolts?: { count: number; adRatio: number };
  /** Kills champions left below this fraction of maximum health. */
  execute?: { threshold: number };
}

export interface Item {
  id: string;
  name: string;
  cost: number;
  stats: ItemStats;
  passives: ItemPassives;
  /** Only one item per group can be owned. */
  groups: string[];
  /** Passive names shown in the shop. Those not in `passives` are not simulated. */
  passiveNames: string[];
  /** What ARAM: Mayhem changes. `passives` replaces the whole set. */
  mayhem?: { passives?: ItemPassives; notSold?: true };
}

/** Mechanics that are in neither data source and have to be checked by a person. */
export interface Rules {
  growth: { base: number; perLevel: number };
  attackSpeedCap: number;
  penetrationPerLethality: number;
  /** Gold value used to turn spare gold into attack damage. */
  goldPerAd: number;
  review: { status: 'reviewed' | 'unreviewed'; date: string; notes: string; sources: { label: string; url: string }[] };
}

export interface SnapshotMeta {
  schema: number;
  patch: string;
  dataDragonVersion: string;
  retrieved: string;
  sources: { label: string; url: string }[];
  /** Fields where the sources disagreed and which one was used. */
  overrides: string[];
}

export interface Snapshot {
  meta: SnapshotMeta;
  rules: Rules;
  champions: Champion[];
  items: Item[];
}

export interface PatchIndex {
  default: string;
  patches: string[];
}

/** Throws with a readable reason when a loaded snapshot is not usable. */
export function assertSnapshot(s: Snapshot): void {
  if (s.meta?.schema !== SNAPSHOT_SCHEMA) throw new Error(`Snapshot schema ${s.meta?.schema} is not supported`);
  const bad = (n: unknown) => typeof n !== 'number' || !Number.isFinite(n) || n < 0;
  for (const c of s.champions) {
    for (const k of ['hp', 'armor', 'ad', 'attackSpeed', 'critMultiplier'] as const) {
      if (bad(c[k]) || c[k] === 0) throw new Error(`${c.name}: ${k} is missing or invalid`);
    }
    for (const k of ['hpPerLevel', 'armorPerLevel', 'adPerLevel', 'attackSpeedPerLevel', 'attackRange', 'attackSpeedRatio'] as const) {
      if (bad(c[k])) throw new Error(`${c.name}: ${k} is missing or invalid`);
    }
  }
  for (const i of s.items) {
    if (bad(i.cost) || Object.values(i.stats).some(bad)) throw new Error(`${i.name}: invalid stats`);
  }
  if (bad(s.rules.attackSpeedCap) || bad(s.rules.growth.base)) throw new Error('Mechanics rules are invalid');
}
