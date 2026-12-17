export interface ArmorModifiers {
  flatReduction?: number;
  percentReduction?: number;
  /** One entry per source; sources multiply together. */
  percentPen?: number[];
  flatPen?: number;
}

/**
 * Order: flat reduction, percent reduction, percent penetration, flat penetration.
 * Only flat reduction can push armor below zero, and the later steps do nothing to armor at or below zero.
 */
export function effectiveArmor(armor: number, m: ArmorModifiers): number {
  let a = armor - (m.flatReduction ?? 0);
  if (a <= 0) return a;
  a *= 1 - (m.percentReduction ?? 0);
  for (const p of m.percentPen ?? []) a *= 1 - p;
  return Math.max(0, a - (m.flatPen ?? 0));
}

export function physicalMultiplier(armor: number): number {
  return armor >= 0 ? 100 / (100 + armor) : 2 - 100 / (100 - armor);
}
