import type { Champion, Item } from './schema';

/** Attackers whose basic attacks break the generic model. Not offered as attackers; still valid targets. */
export const UNSUPPORTED_ATTACKERS: Record<string, string> = {
  Akshan: 'fires a second shot',
  Aphelios: 'weapons change every attack',
  Ashe: 'critical strikes slow instead of dealing bonus damage',
  Azir: 'attacks through soldiers',
  Belveth: 'has no attack speed cap and reduced on-hit damage',
  Graves: 'fires pellets and reloads',
  Jhin: 'converts attack speed to damage and reloads',
  Kalista: 'has reduced attack damage',
  Senna: 'has modified critical strikes and attack speed',
  Yasuo: 'doubles critical strike chance and reduces critical damage',
  Yone: 'doubles critical strike chance and reduces critical damage',
  Zeri: 'attacks with an ability',
};

/** Melee champions with more than 300 attack range. Everyone else is judged by range alone. */
const LONG_MELEE = new Set(['Lillia']);
export const isRanged = (c: Champion) => c.attackRange >= 300 && !LONG_MELEE.has(c.id);

/** Items whose unsimulated passives add no single-target basic attack damage. */
const NO_DAMAGE_PASSIVE = new Set(['3006', '3172', '3026', '3033', '3046', '3072', '3139', '3155', '3156', '3814', '6333', '6673', '6675', '6694', '6695', '6696', '3142', '3179']);

/** Text for passives that could change attack damage but are left out, or null when nothing is missing. */
export function missingDamage(item: Item): string | null {
  if (NO_DAMAGE_PASSIVE.has(item.id) || Object.keys(item.passives).length > 0 || item.passiveNames.length === 0) return null;
  return `Stats only: ${item.passiveNames.join(', ')} not simulated`;
}
