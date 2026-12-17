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

/** Damage before armor on every nth attack, at full health. */
export interface NthAttack {
  every: number;
  damage: number;
  /** Multiplier on a target with no health left. */
  maxMultiplier: number;
}

/** True damage on every nth attack, as a share of maximum health. */
export interface TrueHit {
  every: number;
  share: number;
  minimum: number;
}

/** Damage of one attack after armor, split by where it came from. */
export interface HitDamage {
  attack: number;
  crit: number;
  onHit: number;
  nthAttack: number;
  /** From the champion, not from items. Ignores armor. */
  trueDamage: number;
  giantSlayer: number;
  total: number;
}

export function expectedCritMultiplier(chance: number, multiplier: number): number {
  return 1 + Math.min(1, Math.max(0, chance)) * (multiplier - 1);
}

/**
 * Expected damage of one attack on a target at `health`.
 * The on-hit parts use health before the attack and never crit. Penetration and bonus damage apply to
 * every physical part. `nth` is the raw damage of "every nth attack" passives on this attack.
 * True damage skips armor, but Giant Slayer raises it: its text covers all damage.
 */
export function hitDamage(p: AttackProfile, health: number, nth = 0, trueDamage = 0): HitDamage {
  const attack = p.ad * p.armorMultiplier;
  const crit = attack * (expectedCritMultiplier(p.critChance, p.critMultiplier) - 1);
  const onHit = p.onHitCurrentHealth * Math.max(0, health) * p.armorMultiplier;
  const nthAttack = nth * p.armorMultiplier;
  const giantSlayer = (attack + crit + onHit + nthAttack + trueDamage) * p.bonusDamage;
  return { attack, crit, onHit, nthAttack, trueDamage, giantSlayer, total: attack + crit + onHit + nthAttack + trueDamage + giantSlayer };
}

/** True damage on attack `number`, or the average per attack when no number is given. */
export function trueHitDamage(hit: TrueHit | null, maxHealth: number, number?: number): number {
  if (!hit) return 0;
  const damage = Math.max(hit.minimum, hit.share * maxHealth);
  if (number === undefined) return damage / hit.every;
  return number % hit.every === 0 ? damage : 0;
}

/** Raw damage these passives add to attack `number`, or their average per attack when no number is given. */
export function nthAttackDamage(list: NthAttack[], healthShare: number, number?: number): number {
  const missing = 1 - Math.min(1, Math.max(0, healthShare));
  return list.reduce((sum, x) => {
    const damage = x.damage * (1 + (x.maxMultiplier - 1) * missing);
    if (number === undefined) return sum + damage / x.every;
    return number % x.every === 0 ? sum + damage : sum;
  }, 0);
}
