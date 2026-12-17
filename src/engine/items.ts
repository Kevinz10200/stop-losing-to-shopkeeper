import type { Item, ItemPassives, ItemStats } from '../data/schema';
import { itemName } from '../data/support';

export interface Purchase {
  key: string;
  name: string;
  cost: number;
  stats: ItemStats;
  passives: ItemPassives;
  groups: string[];
}

export interface Loadout {
  ad: number;
  attackSpeed: number;
  critChance: number;
  critDamage: number;
  percentPen: number[];
  lethality: number;
  onHitCurrentHealth: number;
  giantSlayer: { maxBonus: number; atBonusHealth: number }[];
  executeBelow: number;
  /** Still depends on the attacker's level. `ranged` is already applied. */
  nthAttacks: Required<ItemPassives>['nthAttack'][];
  flurry: Required<ItemPassives>['flurry'] | null;
  bolts: Required<ItemPassives>['bolts'] | null;
}

export const NO_STATS: ItemStats = { ad: 0, attackSpeed: 0, critChance: 0, critDamage: 0, armorPen: 0, lethality: 0 };

export const toPurchase = (i: Item): Purchase => ({ key: i.id, name: itemName(i), cost: i.cost, stats: i.stats, passives: i.passives, groups: i.groups });

/** Why `item` cannot be bought on top of `owned`, or null when it can. */
export function purchaseConflict(item: Purchase, owned: Purchase[]): string | null {
  const same = owned.find((o) => o.key === item.key);
  if (same) return `${item.name} is already in the build`;
  const clash = owned.find((o) => o.groups.some((g) => item.groups.includes(g)));
  return clash ? `Cannot be owned together with ${clash.name}` : null;
}

/** Like `purchaseConflict`, and also knows items that melee champions cannot buy. */
export const cannotBuy = (item: Purchase, owned: Purchase[], ranged: boolean): string | null =>
  item.passives.bolts && !ranged ? 'Only ranged champions can buy this' : purchaseConflict(item, owned);

export function combine(purchases: Purchase[], ranged: boolean): Loadout {
  const out: Loadout = { ad: 0, attackSpeed: 0, critChance: 0, critDamage: 0, percentPen: [], lethality: 0, onHitCurrentHealth: 0, giantSlayer: [], executeBelow: 0, nthAttacks: [], flurry: null, bolts: null };
  for (const { stats: s, passives: p } of purchases) {
    out.ad += s.ad;
    out.attackSpeed += s.attackSpeed;
    out.critChance += s.critChance;
    out.critDamage += s.critDamage;
    out.lethality += s.lethality;
    if (s.armorPen > 0) out.percentPen.push(s.armorPen);
    if (p.currentHealthOnHit) out.onHitCurrentHealth += ranged ? p.currentHealthOnHit.ranged : p.currentHealthOnHit.melee;
    if (p.giantSlayer) out.giantSlayer.push(p.giantSlayer);
    if (p.nthAttack) out.nthAttacks.push({ ...p.nthAttack, ranged: ranged ? p.nthAttack.ranged : 1 });
    if (p.flurry) out.flurry = p.flurry;
    if (p.bolts && ranged) out.bolts = p.bolts;
    if (p.execute) out.executeBelow = Math.max(out.executeBelow, p.execute.threshold);
  }
  return out;
}
