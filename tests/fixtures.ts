import { readFileSync } from 'node:fs';
import type { Champion, Item, Rules, Snapshot } from '../src/data/schema';
import type { Attacker, Target } from '../src/engine/compare';
import { toPurchase } from '../src/engine/items';
import { championAtLevel } from '../src/engine/stats';

const read = <T>(path: string) => JSON.parse(readFileSync(new URL(`../public/data/${path}`, import.meta.url), 'utf8')) as T;
export const index = read<{ default: string; patches: string[] }>('index.json');
export const loadSnapshot = (patch: string): Snapshot => ({
  meta: read(`${patch}/meta.json`),
  rules: read(`${patch}/rules.json`),
  champions: read(`${patch}/champions.json`),
  items: read(`${patch}/items.json`),
});
/** Fixed patch, so new patches never break these numbers. */
export const snap = loadSnapshot('16.24');
export const rules: Rules = snap.rules;
export const champion = (id: string): Champion => snap.champions.find((c) => c.id === id)!;
export const item = (id: string) => toPurchase(snap.items.find((i) => i.id === id) as Item);
export const LDR = item('3036');
export const MORTAL = item('3033');
export const BOTRK = item('3153');
export const KRAKEN = item('6672');
export const IE = item('3031');
export const PD = item('3046');

export function attacker(id: string, level: number, build = [IE], ranged = true): Attacker {
  const c = champion(id);
  const s = championAtLevel(c, level, rules);
  return { level, ad: s.ad, baseAttackSpeed: c.attackSpeed, attackSpeedRatio: c.attackSpeedRatio, levelAttackSpeed: s.levelAttackSpeed, critMultiplier: c.critMultiplier, ranged, bonus: { ad: 0, attackSpeed: 0, critChance: 0 }, build, trueHit: null };
}
export function target(id: string, level: number, bonusHealth = 0, bonusArmor = 0): Target {
  const s = championAtLevel(champion(id), level, rules);
  return { maxHealth: s.hp + bonusHealth, bonusHealth, armor: s.armor + bonusArmor };
}
