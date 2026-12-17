import type { Champion, Item, Snapshot } from '../data/schema';
import { isRanged } from '../data/support';
import { RAW_KEY, rawPurchase } from '../engine/compare';
import type { Attacker, Target } from '../engine/compare';
import { toPurchase } from '../engine/items';
import type { Purchase } from '../engine/items';
import { championAtLevel } from '../engine/stats';
import { CUSTOM } from '../scenarios/scenario';
import type { Overrides, Scenario } from '../scenarios/scenario';

const byId = <T extends { id: string }>(list: T[], id: string): T => {
  const found = list.find((x) => x.id === id);
  if (!found) throw new Error(`${id} is not in this patch`);
  return found;
};

export function withOverrides(item: Item, overrides: Overrides): Purchase {
  const p = toPurchase(item);
  const o = overrides[item.id];
  if (!o) return p;
  const { onHit, giantSlayer, cost, ...stats } = o;
  const passives = { ...p.passives };
  if (onHit !== undefined && passives.currentHealthOnHit) passives.currentHealthOnHit = { ranged: onHit, melee: onHit };
  if (giantSlayer !== undefined && passives.giantSlayer) passives.giantSlayer = { ...passives.giantSlayer, maxBonus: giantSlayer };
  return { ...p, cost: cost ?? p.cost, stats: { ...p.stats, ...stats }, passives };
}

export function naturalTarget(s: Scenario['target'], snap: Snapshot): { health: number; armor: number } {
  if (s.id === CUSTOM) return s.custom;
  const v = championAtLevel(byId(snap.champions, s.id), s.level, snap.rules);
  return { health: v.hp, armor: v.armor };
}

export function resolveTarget(s: Scenario['target'], snap: Snapshot): Target {
  const natural = naturalTarget(s, snap);
  const maxHealth = Math.max(1, natural.health + s.bonusHealth);
  return { maxHealth, bonusHealth: maxHealth - natural.health, armor: Math.max(0, natural.armor + s.bonusArmor) };
}

export function resolveRanged(a: Scenario['attacker'], champion: Champion | null): boolean {
  return a.range === 'auto' ? (champion ? isRanged(champion) : true) : a.range === 'ranged';
}

/** Vayne's usual order: Q first, then W. Her W goes up at these levels. */
const W_LEVELS = [2, 8, 10, 12, 13];

/** Rank of Vayne's W, or null for anyone without a simulated ability. A rank needs about two levels each. */
export function resolveWRank(a: Scenario['attacker'], champion: Champion | null): number | null {
  if (!champion?.trueDamageHit) return null;
  return Math.min(5, Math.ceil(a.level / 2), a.wRank ?? W_LEVELS.filter((l) => l <= a.level).length);
}

export function resolveAttacker(s: Scenario, snap: Snapshot): Attacker {
  const a = s.attacker;
  const build = a.build.map((id) => withOverrides(byId(snap.items, id), s.overrides));
  if (a.id === CUSTOM) {
    return { level: a.level, ad: a.custom.ad, baseAttackSpeed: a.custom.attackSpeed, attackSpeedRatio: a.custom.attackSpeed, levelAttackSpeed: 0, critMultiplier: 2, ranged: resolveRanged(a, null), bonus: a.extra, build, trueHit: null };
  }
  const c = byId(snap.champions, a.id);
  const v = championAtLevel(c, a.level, snap.rules);
  const rank = resolveWRank(a, c);
  const w = c.trueDamageHit;
  const trueHit = w && rank ? { every: w.every, share: w.share[rank - 1], minimum: w.minimum[rank - 1] } : null;
  return { level: a.level, ad: v.ad, baseAttackSpeed: c.attackSpeed, attackSpeedRatio: c.attackSpeedRatio, levelAttackSpeed: v.levelAttackSpeed, critMultiplier: c.critMultiplier, ranged: resolveRanged(a, c), bonus: a.extra, build, trueHit };
}

export function resolveOption(key: string, s: Scenario, snap: Snapshot): Purchase {
  if (key !== RAW_KEY) return withOverrides(byId(snap.items, key), s.overrides);
  const { cost, ...stats } = s.raw;
  return { ...rawPurchase(stats, cost), name: stats.critChance > 0 || stats.attackSpeed > 0 ? 'Raw stats' : 'Raw attack damage' };
}
