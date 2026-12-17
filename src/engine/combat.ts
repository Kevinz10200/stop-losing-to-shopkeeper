import { hitDamage, nthAttackDamage, trueHitDamage } from './damage';
import type { AttackProfile, HitDamage, NthAttack, TrueHit } from './damage';

export const MAX_ATTACKS = 5000;

/** Attack speed burst that starts on an attack. The cooldown runs from the moment it starts. */
export interface Flurry {
  /** Attacks per second while it is active, with the cap applied. */
  attacksPerSecond: number;
  duration: number;
  cooldown: number;
  /** Average seconds each later attack takes off the cooldown. */
  refund: number;
}

export interface FightInput {
  profile: AttackProfile;
  attacksPerSecond: number;
  maxHealth: number;
  /** The target dies when left below this fraction of maximum health. */
  executeBelow: number;
  /** Counted from the first attack of the fight. */
  nthAttacks: NthAttack[];
  trueHit: TrueHit | null;
  flurry: Flurry | null;
  /** Extra hits on other enemies in range. They never touch the main target. */
  bolts: { count: number; adRatio: number } | null;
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
  /** First attack lands at 0 s, so this is (attacks - 1) / attack speed unless Flurry changes it. Infinity if not killed. */
  timeToKill: number;
  /** Attacks with the last one counted only as far as it was needed. Removes whole-attack rounding. */
  fractionalAttacks: number;
  /** Maximum health / time, using fractional attacks. Excludes overkill. */
  sustainedDps: number;
  averageHit: number;
  overkill: number;
  hits: Hit[];
}

/** Gives each attack in turn its time and the attack speed that follows it. */
function attackClock(aps: number, flurry: Flurry | null): () => { time: number; speed: number } {
  let n = 0;
  let clock = 0;
  let activeUntil = 0;
  let readyAt = 0;
  return () => {
    n++;
    if (!flurry) return { time: (n - 1) / aps, speed: aps };
    const time = clock;
    if (time >= readyAt) {
      activeUntil = time + flurry.duration;
      readyAt = time + flurry.cooldown;
    } else readyAt -= flurry.refund;
    const speed = time < activeUntil ? flurry.attacksPerSecond : aps;
    clock += 1 / speed;
    return { time, speed };
  };
}

/** Expected-damage fight: every attack deals its average damage. Pass `record: false` to skip the log. */
export function fight(input: FightInput, record = true): FightResult {
  const { profile, attacksPerSecond: aps, maxHealth, executeBelow, nthAttacks, trueHit, flurry } = input;
  const numbers = [aps, maxHealth, executeBelow, ...Object.values(profile), ...nthAttacks.flatMap((x) => Object.values(x)), ...Object.values(trueHit ?? {}), ...Object.values(flurry ?? {}), ...Object.values(input.bolts ?? {})];
  if (numbers.some((n) => !Number.isFinite(n))) throw new RangeError('Fight inputs must be finite numbers');
  if (maxHealth <= 0) throw new RangeError('Maximum health must be above zero');

  const never: FightResult = { killed: false, attacks: 0, timeToKill: Infinity, fractionalAttacks: Infinity, sustainedDps: 0, averageHit: 0, overkill: 0, hits: [] };
  if (aps <= 0) return never;

  const threshold = maxHealth * executeBelow;
  const hits: Hit[] = [];
  let health = maxHealth;
  const next = attackClock(aps, flurry);
  for (let n = 1; n <= MAX_ATTACKS; n++) {
    const { time, speed } = next();
    const damage = hitDamage(profile, health, nthAttackDamage(nthAttacks, health / maxHealth, n), trueHitDamage(trueHit, maxHealth, n));
    if (!(damage.total > 0)) return never;
    const left = health - damage.total;
    const dead = left <= 0 || left < threshold;
    const overkill = Math.max(0, -left);
    if (record) hits.push({ number: n, time, healthBefore: health, healthAfter: dead ? 0 : left, damage, overkill });
    if (dead) {
      const needed = Math.min(1, (health - threshold) / damage.total);
      const fractionalAttacks = n - 1 + needed;
      return {
        killed: true,
        attacks: n,
        timeToKill: time,
        fractionalAttacks,
        sustainedDps: flurry ? maxHealth / (time + needed / speed) : (maxHealth * aps) / fractionalAttacks,
        averageHit: maxHealth / fractionalAttacks,
        overkill,
        hits,
      };
    }
    health = left;
  }
  return { ...never, attacks: MAX_ATTACKS, hits };
}

export interface GroupResult {
  killed: boolean;
  /** When the last enemy dies. */
  timeToKill: number;
  /** Everyone's health over that time, with the last attack counted only as far as it was needed. */
  sustainedDps: number;
}

/**
 * Kills `enemies` identical targets one after the other. All stand in range, so bolts wear the others down meanwhile.
 * With one enemy this is the same as `fight`.
 */
export function fightGroup(input: FightInput, enemies: number): GroupResult {
  const { profile, attacksPerSecond: aps, maxHealth, nthAttacks, trueHit, flurry, bolts } = input;
  const never: GroupResult = { killed: false, timeToKill: Infinity, sustainedDps: 0 };
  if (aps <= 0) return never;
  const threshold = maxHealth * input.executeBelow;
  // Bolts crit and carry BotRK like the attack does, but not Kraken or Vayne's W.
  const boltProfile = bolts && { ...profile, ad: profile.ad * bolts.adRatio };
  const next = attackClock(aps, flurry);
  let alive = Array.from({ length: enemies }, () => maxHealth);
  let onTarget = 0;
  for (let n = 1; n <= MAX_ATTACKS; n++) {
    const { time, speed } = next();
    const health = alive[0];
    onTarget++;
    const damage = hitDamage(profile, health, nthAttackDamage(nthAttacks, health / maxHealth, n), trueHitDamage(trueHit, maxHealth, onTarget)).total;
    if (!(damage > 0)) return never;
    const left = alive.map((h, i) => (i === 0 ? h - damage : boltProfile && i <= bolts.count ? h - hitDamage(boltProfile, h).total : h));
    const dead = (h: number) => h <= 0 || h < threshold;
    if (dead(left[0])) onTarget = 0;
    alive = left.filter((h) => !dead(h));
    if (alive.length === 0) {
      const needed = Math.min(1, (health - threshold) / damage);
      return { killed: true, timeToKill: time, sustainedDps: (enemies * maxHealth) / (time + needed / speed) };
    }
  }
  return never;
}
