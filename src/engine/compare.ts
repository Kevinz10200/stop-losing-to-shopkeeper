import type { Rules } from '../data/schema';
import { effectiveArmor, physicalMultiplier } from './armor';
import { fight, fightGroup } from './combat';
import type { FightInput, FightResult, GroupResult } from './combat';
import { hitDamage, nthAttackDamage, trueHitDamage } from './damage';
import type { HitDamage, TrueHit } from './damage';
import { cannotBuy, combine, NO_STATS, purchaseConflict } from './items';
import type { Loadout, Purchase } from './items';
import { attacksPerSecond } from './stats';

export interface Attacker {
  level: number;
  /** Base plus level growth, before items. */
  ad: number;
  baseAttackSpeed: number;
  attackSpeedRatio: number;
  levelAttackSpeed: number;
  critMultiplier: number;
  ranged: boolean;
  bonus: { ad: number; attackSpeed: number; critChance: number };
  build: Purchase[];
  trueHit: TrueHit | null;
}

export interface Target {
  maxHealth: number;
  /** Health above base and level growth. The only part Giant Slayer looks at. */
  bonusHealth: number;
  armor: number;
}

export type Metric = 'ttk' | 'dps' | 'hit';
export type GoldMode = 'slot' | 'gold';

export interface Outcome {
  key: string;
  name: string;
  cost: number;
  /** Gold counted for this option, including the attack damage top-up in equal-gold mode. */
  goldSpent: number;
  topUpAd: number;
  conflict: string | null;
  totalAd: number;
  attackSpeed: number;
  attackSpeedCapped: boolean;
  critChance: number;
  critMultiplier: number;
  effectiveArmor: number;
  /** Share of physical damage the target's armor blocks, 0..1. */
  damageReduction: number;
  giantSlayerBonus: number;
  firstHit: HitDamage;
  /** Damage of every nth attack on a target at full health, after armor. Null without such a passive. */
  nthHit: { every: number; damage: number } | null;
  /** Average attack with the target at each share of maximum health. Every-nth-attack damage is spread evenly. */
  hitAt: { share: number; damage: HitDamage }[];
  fight: FightResult;
  /** Killing the target and the other enemies near it. Null when it stands alone. */
  group: GroupResult | null;
  input: FightInput;
  dpsGain: number;
  dpsGainPerThousandGold: number;
}

const SHARES = [1, 0.75, 0.5, 0.25, 0.1];

export function fightInput(attacker: Attacker, loadout: Loadout, target: Target, rules: Rules): FightInput & { effectiveArmor: number } {
  const armor = effectiveArmor(target.armor, { percentPen: loadout.percentPen, flatPen: loadout.lethality * rules.penetrationPerLethality });
  const bonusDamage = loadout.giantSlayer.reduce((sum, g) => sum + g.maxBonus * Math.min(1, Math.max(0, target.bonusHealth) / g.atBonusHealth), 0);
  const speed = (extra: number) => attacksPerSecond(attacker.baseAttackSpeed, attacker.attackSpeedRatio, attacker.levelAttackSpeed + attacker.bonus.attackSpeed + loadout.attackSpeed + extra, rules.attackSpeedCap);
  const critChance = attacker.bonus.critChance + loadout.critChance;
  const f = loadout.flurry;
  return {
    effectiveArmor: armor,
    profile: {
      ad: attacker.ad + attacker.bonus.ad + loadout.ad,
      critChance,
      critMultiplier: attacker.critMultiplier + loadout.critDamage,
      onHitCurrentHealth: loadout.onHitCurrentHealth,
      armorMultiplier: physicalMultiplier(armor),
      bonusDamage,
    },
    attacksPerSecond: speed(0),
    maxHealth: target.maxHealth,
    executeBelow: loadout.executeBelow,
    trueHit: attacker.trueHit,
    bolts: loadout.bolts,
    flurry: f && { attacksPerSecond: speed(f.attackSpeed), duration: f.duration, cooldown: f.cooldown, refund: f.perAttack + (f.perCrit - f.perAttack) * Math.min(1, Math.max(0, critChance)) },
    nthAttacks: loadout.nthAttacks.map((x) => ({ every: x.every, damage: (x.damage + x.perLevel * Math.max(0, attacker.level - x.fromLevel + 1)) * x.ranged, maxMultiplier: x.maxMultiplier })),
  };
}

/** Candidates with any equal-gold attack damage added. Order and keys are kept. */
export function applyGoldMode(candidates: Purchase[], build: Purchase[], mode: GoldMode, rules: Rules) {
  const usable = candidates.filter((c) => !purchaseConflict(c, build));
  const budget = Math.max(0, ...usable.map((c) => c.cost));
  return candidates.map((c) => {
    const topUpAd = mode === 'gold' ? Math.max(0, budget - c.cost) / rules.goldPerAd : 0;
    return { purchase: { ...c, stats: { ...c.stats, ad: c.stats.ad + topUpAd } }, cost: c.cost, topUpAd, goldSpent: mode === 'gold' ? budget : c.cost };
  });
}

export function compare(attacker: Attacker, target: Target, candidates: Purchase[], rules: Rules, mode: GoldMode = 'slot', nearby = 0): { baseline: Outcome; options: Outcome[] } {
  const evaluate = (purchase: Purchase | null, gold: { cost: number; topUpAd: number; goldSpent: number }, baseDps: number): Outcome => {
    const loadout = combine(purchase ? [...attacker.build, purchase] : attacker.build, attacker.ranged);
    const input = fightInput(attacker, loadout, target, rules);
    const result = fight(input);
    const gain = result.sustainedDps - baseDps;
    return {
      key: purchase?.key ?? 'none',
      name: purchase?.name ?? 'No purchase',
      ...gold,
      conflict: purchase ? cannotBuy(purchase, attacker.build, attacker.ranged) : null,
      totalAd: input.profile.ad,
      attackSpeed: input.attacksPerSecond,
      attackSpeedCapped: input.attacksPerSecond >= rules.attackSpeedCap,
      critChance: Math.min(1, Math.max(0, input.profile.critChance)),
      critMultiplier: input.profile.critMultiplier,
      effectiveArmor: input.effectiveArmor,
      damageReduction: 1 - input.profile.armorMultiplier,
      giantSlayerBonus: input.profile.bonusDamage,
      firstHit: hitDamage(input.profile, target.maxHealth, nthAttackDamage(input.nthAttacks, 1, 1), trueHitDamage(input.trueHit, target.maxHealth, 1)),
      nthHit: input.nthAttacks.length ? { every: input.nthAttacks[0].every, damage: input.nthAttacks.reduce((sum, x) => sum + x.damage, 0) * input.profile.armorMultiplier } : null,
      hitAt: SHARES.map((share) => ({ share, damage: hitDamage(input.profile, target.maxHealth * share, nthAttackDamage(input.nthAttacks, share), trueHitDamage(input.trueHit, target.maxHealth)) })),
      fight: result,
      group: nearby > 0 ? fightGroup(input, nearby + 1) : null,
      input,
      dpsGain: purchase ? gain : 0,
      dpsGainPerThousandGold: purchase && gold.goldSpent > 0 ? (gain / gold.goldSpent) * 1000 : 0,
    };
  };
  const baseline = evaluate(null, { cost: 0, topUpAd: 0, goldSpent: 0 }, 0);
  const options = applyGoldMode(candidates, attacker.build, mode, rules).map(({ purchase, ...gold }) => evaluate(purchase, gold, baseline.fight.sustainedDps));
  return { baseline, options };
}

export function metricValue(f: FightResult, metric: Metric): number {
  return metric === 'ttk' ? f.timeToKill : metric === 'dps' ? f.sustainedDps : f.averageHit;
}

/** Relative gap below which two results count as a tie. */
export const TIE = 1e-9;

/** 1 if a is better, -1 if b is better, 0 for a tie. `margin` is the gap as a share of the larger value. */
export function duel(a: number, b: number, metric: Metric): { winner: 1 | 0 | -1; margin: number } {
  if (a === b) return { winner: 0, margin: 0 };
  const margin = a === Infinity || b === Infinity ? 1 : Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b));
  if (margin <= TIE) return { winner: 0, margin: 0 };
  return { winner: (metric === 'ttk' ? a < b : a > b) ? 1 : -1, margin };
}

/** Best options on a metric. More than one key means a tie. */
export function winners(options: Outcome[], metric: Metric): string[] {
  const usable = options.filter((o) => !o.conflict && o.fight.killed);
  return usable.filter((o) => usable.every((x) => duel(metricValue(o.fight, metric), metricValue(x.fight, metric), metric).winner >= 0)).map((o) => o.key);
}

/** Target with a new total health or armor. Base health stays put, so extra health counts as bonus health. */
export function retarget(t: Target, maxHealth: number, armor: number): Target {
  const base = t.maxHealth - t.bonusHealth;
  return { maxHealth, armor, bonusHealth: maxHealth - base };
}

export interface HeatCell {
  health: number;
  armor: number;
  a: number;
  b: number;
  winner: 1 | 0 | -1;
  margin: number;
}

/** One full simulation per option and cell. Rows follow `armors`, columns follow `healths`. */
export function heatmap(attacker: Attacker, target: Target, a: Purchase, b: Purchase, rules: Rules, metric: Metric, healths: number[], armors: number[]): HeatCell[][] {
  const [la, lb] = [a, b].map((p) => combine([...attacker.build, p], attacker.ranged));
  return armors.map((armor) =>
    healths.map((health) => {
      const t = retarget(target, health, armor);
      const [va, vb] = [la, lb].map((l) => metricValue(fight(fightInput(attacker, l, t, rules), false), metric));
      return { health, armor, a: va, b: vb, ...duel(va, vb, metric) };
    }),
  );
}

export interface Crossing {
  at: number;
  /** Who is ahead above this point. */
  above: 1 | -1;
}

/** Every armor or health value in [min, max] where the sustained DPS lead changes hands. */
export function breakEven(attacker: Attacker, target: Target, a: Purchase, b: Purchase, rules: Rules, axis: 'armor' | 'health', min: number, max: number): Crossing[] {
  const [la, lb] = [a, b].map((p) => combine([...attacker.build, p], attacker.ranged));
  const gap = (x: number) => {
    const t = axis === 'armor' ? retarget(target, target.maxHealth, x) : retarget(target, x, target.armor);
    const [da, db] = [la, lb].map((l) => fight(fightInput(attacker, l, t, rules), false).sustainedDps);
    return Math.abs(da - db) <= TIE * Math.max(da, db) ? 0 : da - db;
  };
  const steps = 240;
  const out: Crossing[] = [];
  let lastX = min;
  let lastSign = Math.sign(gap(min));
  for (let i = 1; i <= steps; i++) {
    const x = min + ((max - min) * i) / steps;
    const sign = Math.sign(gap(x));
    if (sign === 0) continue;
    if (lastSign !== 0 && sign !== lastSign) {
      let lo = lastX;
      let hi = x;
      for (let k = 0; k < 40; k++) {
        const mid = (lo + hi) / 2;
        if (Math.sign(gap(mid)) === lastSign) lo = mid;
        else hi = mid;
      }
      out.push({ at: hi, above: sign as 1 | -1 });
    }
    lastSign = sign;
    lastX = x;
  }
  return out;
}

export const RAW_KEY = 'raw';
export function rawPurchase(stats: Partial<Purchase['stats']>, cost: number): Purchase {
  return { key: RAW_KEY, name: 'Raw attack damage', cost, stats: { ...NO_STATS, ...stats }, passives: {}, groups: [] };
}
