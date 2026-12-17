import type { Item, ItemPassives, ItemStats } from '../data/schema';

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
}

export const NO_STATS: ItemStats = { ad: 0, attackSpeed: 0, critChance: 0, critDamage: 0, armorPen: 0, lethality: 0 };

export const toPurchase = (i: Item): Purchase => ({ key: i.id, name: i.name, cost: i.cost, stats: i.stats, passives: i.passives, groups: i.groups });

/** Why `item` cannot be bought on top of `owned`, or null when it can. */
export function purchaseConflict(item: Purchase, owned: Purchase[]): string | null {
  const same = owned.find((o) => o.key === item.key);
  if (same) return `${item.name} is already in the build`;
  const clash = owned.find((o) => o.groups.some((g) => item.groups.includes(g)));
  return clash ? `Cannot be owned together with ${clash.name}` : null;
}

export function combine(purchases: Purchase[], ranged: boolean): Loadout {
  const out: Loadout = { ad: 0, attackSpeed: 0, critChance: 0, critDamage: 0, percentPen: [], lethality: 0, onHitCurrentHealth: 0, giantSlayer: [], executeBelow: 0 };
  for (const { stats: s, passives: p } of purchases) {
    out.ad += s.ad;
    out.attackSpeed += s.attackSpeed;
    out.critChance += s.critChance;
    out.critDamage += s.critDamage;
    out.lethality += s.lethality;
    if (s.armorPen > 0) out.percentPen.push(s.armorPen);
    if (p.currentHealthOnHit) out.onHitCurrentHealth += ranged ? p.currentHealthOnHit.ranged : p.currentHealthOnHit.melee;
    if (p.giantSlayer) out.giantSlayer.push(p.giantSlayer);
    if (p.execute) out.executeBelow = Math.max(out.executeBelow, p.execute.threshold);
  }
  return out;
}
