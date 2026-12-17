export interface AttackProfile {
  ad: number;
  /** Clamped to 0..1 where it is used. */
  critChance: number;
  /** Total multiplier of a critical strike, e.g. 2.3. */
  critMultiplier: number;
  onHitCurrentHealth: number;
  /** Damage multiplier from effective armor. */
  armorMultiplier: number;
  /** 0.15 = 15% more damage. */
  bonusDamage: number;
}

/** Damage of one attack after armor, split by where it came from. */
export interface HitDamage {
  attack: number;
  crit: number;
  onHit: number;
  giantSlayer: number;
  total: number;
}

export function expectedCritMultiplier(chance: number, multiplier: number): number {
  return 1 + Math.min(1, Math.max(0, chance)) * (multiplier - 1);
}

/**
 * Expected damage of one attack on a target at `health`.
 * The on-hit part uses health before the attack and never crits. Penetration and bonus damage apply to
 * both parts, since both are physical.
 */
export function hitDamage(p: AttackProfile, health: number): HitDamage {
  const attack = p.ad * p.armorMultiplier;
  const crit = attack * (expectedCritMultiplier(p.critChance, p.critMultiplier) - 1);
  const onHit = p.onHitCurrentHealth * Math.max(0, health) * p.armorMultiplier;
  const giantSlayer = (attack + crit + onHit) * p.bonusDamage;
  return { attack, crit, onHit, giantSlayer, total: attack + crit + onHit + giantSlayer };
}
