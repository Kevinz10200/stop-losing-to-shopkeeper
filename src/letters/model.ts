import type { Mode } from '../data/modes';
import type { Snapshot } from '../data/schema';
import { isRanged, UNSUPPORTED_ATTACKERS } from '../data/support';
import { effectiveArmor, physicalMultiplier } from '../engine/armor';
import { compare, duel, winners } from '../engine/compare';
import type { Outcome } from '../engine/compare';
import { expectedCritMultiplier, hitDamage, nthAttackDamage, trueHitDamage } from '../engine/damage';
import { defaultScenario, TARGET_PRESETS } from '../scenarios/scenario';
import type { Scenario } from '../scenarios/scenario';
import { naturalTarget, resolveAttacker, resolveOption, resolveTarget } from '../state/resolve';
import { encode } from '../state/share';

/** Everything a letter calculates goes through the comparator's engine. There is no second set of formulas. */

export const LDR = '3036';
export const BOTRK = '3153';
export const KRAKEN = '6672';

/** Who the reader plays, for the whole letter. */
export interface You {
  id: string;
  owned: string[];
}

export const BUILDS: { label: string; short: string; owned: string[] }[] = [
  { label: 'Nothing', short: 'nothing', owned: [] },
  { label: 'Yun Tal', short: 'Yun Tal', owned: ['3032'] },
  { label: 'Yun Tal and IE', short: 'Yun Tal and IE', owned: ['3032', '3031'] },
];

export const DEFAULT_YOU: You = { id: 'Tristana', owned: BUILDS[2].owned };
export const LEVEL = 18;

/** Ranged champions whose attacks the engine can simulate. */
export const players = (snap: Snapshot) => snap.champions.filter((c) => isRanged(c) && !(c.id in UNSUPPORTED_ATTACKERS));

type TargetChoice = Pick<Scenario['target'], 'id' | 'level' | 'bonusHealth' | 'bonusArmor'>;

/** One fight, as a full comparator scenario. */
export function scene(patch: string, mode: Mode, you: You, target: TargetChoice, candidates: string[]): Scenario {
  const d = defaultScenario(patch, mode);
  const pair: [string, string] = candidates.length > 1 ? [candidates[0], candidates[1]] : d.pair;
  return { ...d, attacker: { ...d.attacker, id: you.id, level: LEVEL, build: you.owned }, target: { ...d.target, ...target }, nearby: 0, candidates, pair };
}

export const run = (s: Scenario, snap: Snapshot): Outcome[] =>
  compare(resolveAttacker(s, snap), resolveTarget(s.target, snap), s.candidates.map((k) => resolveOption(k, s, snap)), snap.rules, s.goldMode, s.nearby).options;

/** Opens the same fight in the comparator. */
export const comparatorLink = (s: Scenario) => `?${encode(s)}`;

const itemIn = (snap: Snapshot, id: string) => {
  const found = snap.items.find((i) => i.id === id);
  if (!found) throw new Error(`Item ${id} is not in patch ${snap.meta.patch}`);
  return found;
};

export const penetration = (snap: Snapshot) => itemIn(snap, LDR).stats.armorPen;
export function passiveShare(snap: Snapshot): { ranged: number; melee: number } {
  const share = itemIn(snap, BOTRK).passives.currentHealthOnHit;
  if (!share) throw new Error(`BotRK has no current-health damage on patch ${snap.meta.patch}`);
  return share;
}

/** What percentage penetration does to some armor, and nothing else the item gives. */
export function penetrate(armor: number, pen: number) {
  const left = effectiveArmor(armor, { percentPen: [pen] });
  const [before, after] = [physicalMultiplier(armor), physicalMultiplier(left)];
  return { armor, left, ignored: armor - left, before, after, gain: after / before - 1 };
}

export const naturalArmor = (snap: Snapshot, id: string, level: number) =>
  naturalTarget({ id, level, bonusHealth: 0, bonusArmor: 0, custom: { health: 1, armor: 0 } }, snap).armor;

/** BotRK's passive alone on a target with `health` left. */
export function passiveDamage(share: number, health: number, armor: number): { raw: number; dealt: number } {
  const only = { ad: 0, critChance: 0, critMultiplier: 2, onHitCurrentHealth: share, bonusDamage: 0 };
  return { raw: hitDamage({ ...only, armorMultiplier: 1 }, health).onHit, dealt: hitDamage({ ...only, armorMultiplier: physicalMultiplier(armor) }, health).onHit };
}

/** Attack damage with average crits, before armor, with only what `you` already own. */
export function ownAttack(s: Scenario, snap: Snapshot): number {
  const p = compare(resolveAttacker(s, snap), resolveTarget(s.target, snap), [], snap.rules).baseline.input.profile;
  return p.ad * expectedCritMultiplier(p.critChance, p.critMultiplier);
}

/** Average attack on a target at a share of its health. */
export function hitAt(o: Outcome, share: number): number {
  const { profile, maxHealth, nthAttacks, trueHit } = o.input;
  return hitDamage(profile, maxHealth * share, nthAttackDamage(nthAttacks, share), trueHitDamage(trueHit, maxHealth)).total;
}

export const fastest = (options: Outcome[]) => winners(options, 'ttk');

/** LDR against BotRK for every target preset and every build above. Nothing is picked by hand. */
export function scoreboard(snap: Snapshot, patch: string, mode: Mode, id: string) {
  const rows = TARGET_PRESETS[mode].map((p) => ({
    label: p.label,
    note: p.note,
    cells: BUILDS.map((b) => {
      const s = scene(patch, mode, { id, owned: b.owned }, p.target, [LDR, BOTRK]);
      const [ldr, botrk] = run(s, snap);
      return { scenario: s, build: b.short, ldr: ldr.fight.timeToKill, botrk: botrk.fight.timeToKill, ...duel(ldr.fight.timeToKill, botrk.fight.timeToKill, 'ttk') };
    }),
  }));
  const all = rows.flatMap((r) => r.cells);
  return { rows, total: all.length, ldr: all.filter((c) => c.winner === 1).length, botrk: all.filter((c) => c.winner === -1).length, tie: all.filter((c) => c.winner === 0).length };
}
