import type { Champion, Rules } from '../data/schema';

export const MAX_LEVEL = 20;

/** Growth units gained by a level: 0 at level 1, 17 at level 18. */
export function growthUnits(level: number, growth: Rules['growth']): number {
  const n = Math.min(MAX_LEVEL, Math.max(1, Math.round(level))) - 1;
  return n * (growth.base + growth.perLevel * n);
}

export function championAtLevel(c: Champion, level: number, rules: Rules) {
  const g = growthUnits(level, rules.growth);
  return {
    hp: c.hp + c.hpPerLevel * g,
    armor: c.armor + c.armorPerLevel * g,
    ad: c.ad + c.adPerLevel * g,
    /** Bonus attack speed from levels, as a fraction. */
    levelAttackSpeed: (c.attackSpeedPerLevel * g) / 100,
  };
}

/** All bonus attack speed adds up first, then scales with the champion's ratio, not the base value. */
export function attacksPerSecond(base: number, ratio: number, bonus: number, cap: number): number {
  return Math.min(cap, base + ratio * bonus);
}
