import { hitDamage } from './damage';
import type { AttackProfile, HitDamage } from './damage';

export const MAX_ATTACKS = 5000;

export interface FightInput {
  profile: AttackProfile;
  attacksPerSecond: number;
  maxHealth: number;
  /** The target dies when left below this fraction of maximum health. */
  executeBelow: number;
}

export interface Hit {
  number: number;
  time: number;
  healthBefore: number;
  healthAfter: number;
  damage: HitDamage;
  overkill: number;
}

export interface FightResult {
  /** False when the target cannot be killed within MAX_ATTACKS. */
  killed: boolean;
  attacks: number;
  /** First attack lands at 0 s, so this is (attacks - 1) / attack speed. Infinity if not killed. */
  timeToKill: number;
  /** Attacks with the last one counted only as far as it was needed. Removes whole-attack rounding. */
  fractionalAttacks: number;
  /** Maximum health / time, using fractional attacks. Excludes overkill. */
  sustainedDps: number;
  averageHit: number;
  overkill: number;
  hits: Hit[];
}

/** Expected-damage fight: every attack deals its average damage. Pass `record: false` to skip the log. */
export function fight(input: FightInput, record = true): FightResult {
  const { profile, attacksPerSecond: aps, maxHealth, executeBelow } = input;
  const numbers = [aps, maxHealth, executeBelow, ...Object.values(profile)];
  if (numbers.some((n) => !Number.isFinite(n))) throw new RangeError('Fight inputs must be finite numbers');
  if (maxHealth <= 0) throw new RangeError('Maximum health must be above zero');

  const never: FightResult = { killed: false, attacks: 0, timeToKill: Infinity, fractionalAttacks: Infinity, sustainedDps: 0, averageHit: 0, overkill: 0, hits: [] };
  if (aps <= 0) return never;

  const threshold = maxHealth * executeBelow;
  const hits: Hit[] = [];
  let health = maxHealth;
  for (let n = 1; n <= MAX_ATTACKS; n++) {
    const damage = hitDamage(profile, health);
    if (!(damage.total > 0)) return never;
    const left = health - damage.total;
    const dead = left <= 0 || left < threshold;
    const overkill = Math.max(0, -left);
    if (record) hits.push({ number: n, time: (n - 1) / aps, healthBefore: health, healthAfter: dead ? 0 : left, damage, overkill });
    if (dead) {
      const fractionalAttacks = n - 1 + Math.min(1, (health - threshold) / damage.total);
      return {
        killed: true,
        attacks: n,
        timeToKill: (n - 1) / aps,
        fractionalAttacks,
        sustainedDps: (maxHealth * aps) / fractionalAttacks,
        averageHit: maxHealth / fractionalAttacks,
        overkill,
        hits,
      };
    }
    health = left;
  }
  return { ...never, attacks: MAX_ATTACKS, hits };
}
