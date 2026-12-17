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

/**
 * Attackers whose own kit adds to plain basic attacks, mostly without casting anything. The generic model is
 * right for the rest of the attack, so they stay available with a warning. Read from the 16.24 ability texts.
 * `ignoresArmor`: the missing part is magic or true damage, which armor penetration does not raise.
 */
export const PARTLY_SIMULATED: Record<string, { missing: string; ignoresArmor: boolean }> = {
  Aatrox: { missing: 'magic damage on an attack every few seconds (passive)', ignoresArmor: true },
  Bard: { missing: 'magic damage from meeps (passive)', ignoresArmor: true },
  Braum: { missing: 'magic damage every fourth hit (passive)', ignoresArmor: true },
  Briar: { missing: 'a stacking bleed (passive)', ignoresArmor: false },
  Caitlyn: { missing: 'Headshot every few attacks (passive)', ignoresArmor: false },
  Corki: { missing: 'part of his attack damage dealt again as true damage (passive)', ignoresArmor: true },
  Darius: { missing: 'a stacking bleed and the attack damage at full stacks (passive)', ignoresArmor: false },
  Diana: { missing: 'magic damage every third attack (passive)', ignoresArmor: true },
  Draven: { missing: 'Spinning Axes (Q)', ignoresArmor: false },
  DrMundo: { missing: 'attack damage from his health (E)', ignoresArmor: false },
  Ekko: { missing: 'magic damage every third hit (passive) and on low-health targets (W)', ignoresArmor: true },
  Fizz: { missing: 'a magic damage bleed (W)', ignoresArmor: true },
  Galio: { missing: 'magic damage on an attack every few seconds (passive)', ignoresArmor: true },
  Gnar: { missing: 'magic damage every third hit (W)', ignoresArmor: true },
  Gwen: { missing: 'magic damage on every attack (passive)', ignoresArmor: true },
  Hecarim: { missing: 'attack damage from his move speed (passive)', ignoresArmor: false },
  JarvanIV: { missing: 'physical damage on the first attack (passive) and attack speed (E)', ignoresArmor: false },
  Jax: { missing: 'stacking attack speed (passive) and magic damage every third attack (R)', ignoresArmor: true },
  Jinx: { missing: 'minigun attack speed and rocket damage (Q)', ignoresArmor: false },
  Kaisa: { missing: 'magic damage on every attack (passive)', ignoresArmor: true },
  Kassadin: { missing: 'magic damage on every attack (W)', ignoresArmor: true },
  Kayle: { missing: 'attack speed and waves (passive) and magic damage on every attack (E)', ignoresArmor: true },
  Kennen: { missing: 'magic damage every fifth attack (W)', ignoresArmor: true },
  KogMaw: { missing: 'magic damage on every attack while W is active', ignoresArmor: true },
  Locke: { missing: 'magic damage on every attack (passive)', ignoresArmor: true },
  Lulu: { missing: 'magic damage from Pix (passive)', ignoresArmor: true },
  Maokai: { missing: 'magic damage on an attack every few seconds (passive)', ignoresArmor: true },
  MasterYi: { missing: 'a double strike every few attacks (passive)', ignoresArmor: false },
  MissFortune: { missing: 'physical damage on the first attack (passive)', ignoresArmor: false },
  Mordekaiser: { missing: 'his magic damage aura (passive)', ignoresArmor: true },
  Naafiri: { missing: 'damage from packmates (passive)', ignoresArmor: false },
  Nautilus: { missing: 'physical damage on the first attack (passive)', ignoresArmor: false },
  Neeko: { missing: 'magic damage every third attack (W)', ignoresArmor: true },
  Nocturne: { missing: 'a stronger attack every few seconds (passive) and attack speed (W)', ignoresArmor: false },
  Olaf: { missing: 'attack speed from missing health (passive)', ignoresArmor: false },
  Orianna: { missing: 'magic damage on every attack (passive)', ignoresArmor: true },
  Qiyana: { missing: 'damage on the first attack (passive)', ignoresArmor: false },
  Quinn: { missing: 'Harrier marks (passive) and their attack speed (W)', ignoresArmor: false },
  Rammus: { missing: 'attack damage from his resistances (passive)', ignoresArmor: false },
  Rell: { missing: 'magic damage and stolen armor on attacks (passive)', ignoresArmor: true },
  Renata: { missing: 'magic damage on marked targets (passive)', ignoresArmor: true },
  Sett: { missing: 'the stronger, faster right punch (passive)', ignoresArmor: false },
  Shyvana: { missing: 'magic damage on every attack (Q)', ignoresArmor: true },
  Skarner: { missing: 'magic damage at full stacks (passive)', ignoresArmor: true },
  TahmKench: { missing: 'magic damage from his health on every attack (passive)', ignoresArmor: true },
  Teemo: { missing: 'magic damage and poison on every attack (E)', ignoresArmor: true },
  Thresh: { missing: 'magic damage on every attack (E)', ignoresArmor: true },
  Tryndamere: { missing: 'critical strike chance from Fury (passive)', ignoresArmor: false },
  TwistedFate: { missing: 'attack speed and magic damage every fourth attack (E)', ignoresArmor: true },
  Twitch: { missing: 'stacking true damage poison (passive)', ignoresArmor: true },
  Urgot: { missing: 'blasts from his legs (passive)', ignoresArmor: false },
  Varus: { missing: 'magic damage on every attack (W)', ignoresArmor: true },
  Vi: { missing: 'physical damage and armor reduction every third hit (W)', ignoresArmor: false },
  Viego: { missing: 'current-health damage on every attack (Q)', ignoresArmor: false },
  Volibear: { missing: 'stacking attack speed and magic damage (passive)', ignoresArmor: true },
  Warwick: { missing: 'magic damage on every attack (passive)', ignoresArmor: true },
  XinZhao: { missing: 'physical damage every third attack (passive)', ignoresArmor: false },
  Yunara: { missing: 'magic damage on critical strikes (passive) and on every attack (Q)', ignoresArmor: true },
  Zaahen: { missing: 'stacking attack damage (passive)', ignoresArmor: false },
  Zed: { missing: 'magic damage on low-health targets (passive)', ignoresArmor: true },
  Ziggs: { missing: 'magic damage on an attack every few seconds (passive)', ignoresArmor: true },
};

/** Shown instead of the full name everywhere except in dropdowns. */
const SHORTHAND: Record<string, string> = { '3036': 'LDR', '3153': 'BotRK', '6672': 'Kraken', '3032': 'Yun Tal', '3085': 'Hurricane' };
export const itemName = (i: Pick<Item, 'id' | 'name'>) => SHORTHAND[i.id] ?? i.name;

/** Melee champions with more than 300 attack range. Everyone else is judged by range alone. */
const LONG_MELEE = new Set(['Lillia']);
export const isRanged = (c: Champion) => c.attackRange >= 300 && !LONG_MELEE.has(c.id);

/** Items whose unsimulated passives add no single-target basic attack damage. */
const NO_DAMAGE_PASSIVE = new Set(['3006', '3172', '3026', '3033', '3046', '3072', '3139', '3155', '3156', '3814', '6333', '6673', '6675', '6694', '6695', '6696', '3142', '3179']);

/** Short remark about how an item is counted, or null when there is nothing to say. */
export const itemRemark = (item: Item): string | null => (item.passives.flurry ? `Counted fully stacked: ${Math.round(item.stats.critChance * 100)}% crit` : missingDamage(item));

/** Text for passives that could change attack damage but are left out, or null when nothing is missing. */
export function missingDamage(item: Item): string | null {
  if (NO_DAMAGE_PASSIVE.has(item.id) || Object.keys(item.passives).length > 0 || item.passiveNames.length === 0) return null;
  return `Stats only: ${item.passiveNames.join(', ')} not simulated`;
}
