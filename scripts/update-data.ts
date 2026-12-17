/**
 * Pull one patch into public/data/<patch>/.
 *
 *   npm run data:update            newest patch
 *   npm run data:update -- 16.24   a specific patch
 *
 * Only public files are read; no Riot API key is involved. Rules that are in neither source (growth
 * formula, attack speed cap...) are copied from the previous snapshot and marked "unreviewed" until a
 * person checks them. Tests refuse an unreviewed patch as the site default.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { assertSnapshot, SNAPSHOT_SCHEMA } from '../src/data/schema';
import type { Champion, Item, ItemPassives, PatchIndex, Rules, Snapshot } from '../src/data/schema';

const ROOT = new URL('../public/data/', import.meta.url);
const DD = 'https://ddragon.leagueoflegends.com';
const CD = 'https://raw.communitydragon.org';

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

async function getJson(url: string): Promise<Json> {
  for (let attempt = 1; ; attempt++) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return (await r.json()) as Json;
    } catch (e) {
      if (attempt === 3) throw new Error(`${url}: ${(e as Error).message}`);
    }
  }
}
/** Game files hold 32-bit floats: 0.3499999940395355 is 0.35. */
const num = (v: unknown): number => (typeof v === 'number' ? Number(v.toPrecision(6)) : 0);
const save = (path: string, data: unknown) => writeFileSync(new URL(path, ROOT), JSON.stringify(data, null, 1) + '\n');
const load = <T>(path: string) => JSON.parse(readFileSync(new URL(path, ROOT), 'utf8')) as T;
const comparePatch = (a: string, b: string) => {
  const [x, y] = [a, b].map((p) => p.split('.').map(Number));
  return x[0] - y[0] || x[1] - y[1];
};

const versions = (await getJson(`${DD}/api/versions.json`)) as unknown as string[];
const wanted = process.argv[2];
if (wanted && !/^\d+\.\d+$/.test(wanted)) throw new Error('Patch must look like 16.24');
const version = wanted ? versions.find((v) => v.startsWith(`${wanted}.`)) : versions[0];
if (!version) throw new Error(`Patch ${wanted} is not on Data Dragon`);
const patch = version.split('.').slice(0, 2).join('.');
console.log(`Pulling patch ${patch} (Data Dragon ${version})`);

const urls = {
  champions: `${DD}/cdn/${version}/data/en_US/champion.json`,
  items: `${DD}/cdn/${version}/data/en_US/item.json`,
  gameItems: `${CD}/${patch}/game/items.cdtb.bin.json`,
};
const [ddChampions, ddItems, gameItems] = await Promise.all(Object.values(urls).map(getJson));
const overrides = new Set<string>();
const problems: string[] = [];

// --- champions: game files, cross-checked against Data Dragon ---
async function readChampion(dd: Json): Promise<Champion> {
  const key = String(dd.id).toLowerCase();
  const bin = await getJson(`${CD}/${patch}/game/data/characters/${key}/${key}.bin.json`);
  const rec = Object.entries(bin).find(
    ([k, v]) => v?.__type === 'CharacterRecord' && k.toLowerCase() === `characters/${key}/characterrecords/root`,
  )?.[1] as Json | undefined;
  if (!rec) throw new Error(`${dd.id}: no character record in the game files`);
  const field = (name: string) => num(rec[name]?.baseValue ?? rec[name]);
  const c: Champion = {
    id: dd.id,
    name: dd.name,
    hp: field('baseHPModifiable'),
    hpPerLevel: field('hpPerLevelModifiable'),
    armor: field('baseArmorModifiable'),
    armorPerLevel: field('armorPerLevelModifiable'),
    ad: field('baseDamageModifiable'),
    adPerLevel: field('damagePerLevelModifiable'),
    attackSpeed: field('attackSpeedModifiable'),
    attackSpeedRatio: field('attackSpeedRatioModifiable'),
    attackSpeedPerLevel: field('attackSpeedPerLevelModifiable'),
    attackRange: field('attackRangeModifiable'),
    critMultiplier: field('critDamageMultiplier'),
  };
  if (dd.id === 'Vayne') {
    const spell = bin['Characters/Vayne/Spells/VayneSilveredBoltsAbility/VayneSilveredBolts']?.mSpell as Json | undefined;
    // Entry 0 is rank 0, so ranks 1 to 5 are entries 1 to 5.
    const ranks = (name: string): number[] => {
      const v = (spell?.DataValues as Json[] | undefined)?.find((d) => d.name === name)?.values as number[] | undefined;
      if (!v || v.length < 6) throw new Error(`Vayne W: "${name}" is gone from the game files. Review this passive by hand.`);
      return v.slice(1, 6).map(num);
    };
    c.trueDamageHit = { every: 3, share: ranks('MaxHealthRatio'), minimum: ranks('DamageFloor') };
  }
  const check = { hp: 'hp', hpPerLevel: 'hpperlevel', armor: 'armor', armorPerLevel: 'armorperlevel', ad: 'attackdamage', adPerLevel: 'attackdamageperlevel', attackSpeed: 'attackspeed', attackSpeedPerLevel: 'attackspeedperlevel', attackRange: 'attackrange' } as const;
  for (const [ours, theirs] of Object.entries(check) as [keyof Champion, string][]) {
    const a = c[ours] as number;
    const b = dd.stats[theirs] as number;
    if (Math.abs(a - b) <= 0.006) continue;
    if (theirs === 'attackdamageperlevel' && b === 0) overrides.add('Attack damage per level: Data Dragon lists 0, so the game files are used');
    else problems.push(`${dd.name} ${ours}: game files ${a}, Data Dragon ${b}`);
  }
  return c;
}
const queue = Object.values(ddChampions.data as Json) as Json[];
const champions: Champion[] = [];
await Promise.all(
  Array.from({ length: 10 }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) champions.push(await readChampion(next));
  }),
);
champions.sort((a, b) => a.name.localeCompare(b.name, 'en'));

// --- items ---
const exclusiveGroups = new Set(
  Object.entries(gameItems).filter(([, v]) => v?.__type === 'ItemGroup' && v.mMaxGroupOwnable === 1).map(([k]) => k),
);
function readPassives(id: string, g: Json, description: string): ItemPassives {
  const value = (name: string): number => {
    const v = (g.mDataValues as Json[] | undefined)?.find((d) => d.mName === name)?.mValue;
    if (typeof v !== 'number') throw new Error(`Item ${id}: "${name}" is gone from the game files. Review this passive by hand.`);
    return num(v);
  };
  if (id === '3153') return { currentHealthOnHit: { ranged: value('RangedValue'), melee: value('MeleeValue') } };
  if (id === '3036') return { giantSlayer: { maxBonus: value('MaxBonusDamagePercent'), atBonusHealth: value('MaxBonusHealth') } };
  if (id === '6672') {
    const part = g.mItemCalculations?.DamageAmount?.mFormulaParts?.[0];
    const steps = part?.mBreakpoints as Json[] | undefined;
    if (typeof part?.mLevel1Value !== 'number' || steps?.length !== 1 || typeof steps[0].mBonusPerLevelAtAndAfter !== 'number') throw new Error('Item 6672: the damage formula changed. Review this passive by hand.');
    return {
      nthAttack: { every: value('AttackCount'), damage: num(part.mLevel1Value), perLevel: num(steps[0].mBonusPerLevelAtAndAfter), fromLevel: num(steps[0].mLevel), ranged: value('RangedDamageMultiplier'), maxMultiplier: value('MaxAmpNumber') },
    };
  }
  if (id === '3032') {
    return { flurry: { attackSpeed: value('ASMod'), duration: value('ASDuration'), cooldown: value('Cooldown'), perAttack: value('AACDR'), perCrit: value('CritCDR') } };
  }
  if (id === '3085') {
    const adRatio = g.mItemCalculations?.BoltDamage?.mFormulaParts?.[0]?.mSubpart?.mNumber as unknown;
    const count = Number(/bolts at (\d+) additional/.exec(description)?.[1]);
    if (typeof adRatio !== 'number' || !count) throw new Error('Item 3085: the bolts changed. Review this passive by hand.');
    return { bolts: { count, adRatio: num(adRatio) } };
  }
  if (id === '6676') return { execute: { threshold: value('ExecuteThreshold') } };
  return {};
}
/** The game files call ARAM: Mayhem "Kiwi" and list only the values it changes. */
function inMayhem(g: Json): Json {
  const changed = (g.DataValuesModeOverride?.Kiwi?.DataValues as Json[] | undefined) ?? [];
  const names = new Set(changed.map((d) => d.mName));
  return { ...g, mDataValues: [...((g.mDataValues as Json[] | undefined) ?? []).filter((d) => !names.has(d.mName)), ...changed] };
}
const items: Item[] = [];
for (const [id, dd] of Object.entries(ddItems.data as Json)) {
  const g = gameItems[`Items/${id}`] as Json | undefined;
  if (Number(id) >= 10000 || !dd.maps['11'] || !dd.gold.purchasable || dd.requiredChampion || dd.requiredAlly || !g) continue;
  const stats = {
    ad: num(g.mFlatPhysicalDamageMod),
    attackSpeed: num(g.mPercentAttackSpeedMod),
    critChance: num(g.mFlatCritChanceMod),
    critDamage: num(g.mFlatCritDamageMod),
    armorPen: num(g.mPercentArmorPenetrationMod),
    lethality: num(g.PhysicalLethality),
  };
  if (dd.gold.total < 1000 || Object.values(stats).every((v) => v === 0)) continue;
  for (const [ours, theirs] of [['ad', 'FlatPhysicalDamageMod'], ['attackSpeed', 'PercentAttackSpeedMod'], ['critChance', 'FlatCritChanceMod']] as const) {
    if (Math.abs(stats[ours] - (dd.stats[theirs] ?? 0)) > 0.006) problems.push(`${dd.name} ${ours}: game files ${stats[ours]}, Data Dragon ${dd.stats[theirs] ?? 0}`);
  }
  // Yun Tal starts at 0% and builds crit with attacks. It is always counted fully stacked.
  if (id === '3032') {
    const max = (g.mDataValues as Json[] | undefined)?.find((d) => d.mName === 'CritMax')?.mValue;
    if (typeof max !== 'number') throw new Error('Item 3032: "CritMax" is gone from the game files. Review this passive by hand.');
    stats.critChance = num(max / 100);
  }
  const passives = readPassives(id, g, dd.description);
  const mayhemPassives = readPassives(id, inMayhem(g), dd.description);
  const mayhem = {
    ...(JSON.stringify(mayhemPassives) !== JSON.stringify(passives) && { passives: mayhemPassives }),
    ...(!dd.maps['12'] && { notSold: true as const }),
  };
  items.push({
    id,
    name: dd.name,
    cost: dd.gold.total,
    stats,
    passives,
    groups: ((g.mItemGroups as string[]) ?? []).filter((x) => exclusiveGroups.has(x)),
    passiveNames: [...String(dd.description).matchAll(/<(?:passive|active)>(.*?)<\/(?:passive|active)>/g)]
      .map((m) => m[1].replace(/<[^>]+>/g, '').trim())
      .filter((x, i, all) => x && all.indexOf(x) === i && !/^(active|passive)$/i.test(x)),
    ...(Object.keys(mayhem).length > 0 && { mayhem }),
  });
}
items.sort((a, b) => a.name.localeCompare(b.name, 'en'));
for (const id of ['3036', '3033', '3153', '3031', '6672', '3032', '3085']) if (!items.some((i) => i.id === id)) problems.push(`Featured item ${id} is missing`);
if (problems.length) {
  console.error(`\nThe two sources disagree. Nothing was written:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}

// --- rules: kept if this patch was already reviewed, else inherited as unreviewed ---
const index: PatchIndex = existsSync(new URL('index.json', ROOT)) ? load('index.json') : { default: patch, patches: [] };
const previous = index.patches.filter((p) => comparePatch(p, patch) < 0).sort(comparePatch).at(-1);
let rules: Rules;
if (existsSync(new URL(`${patch}/rules.json`, ROOT))) rules = load(`${patch}/rules.json`);
else {
  const from = previous ?? index.patches.at(-1);
  if (!from) throw new Error('No earlier rules.json to inherit from');
  rules = load<Rules>(`${from}/rules.json`);
  rules.review = { ...rules.review, status: 'unreviewed', date: '', notes: `Copied from ${from}; not yet checked against the ${patch} patch notes.` };
}

const snapshot: Snapshot = {
  meta: {
    schema: SNAPSHOT_SCHEMA,
    patch,
    dataDragonVersion: version,
    retrieved: new Date().toISOString().slice(0, 10),
    sources: [
      { label: 'Riot Data Dragon: champions', url: urls.champions },
      { label: 'Riot Data Dragon: items', url: urls.items },
      { label: 'CommunityDragon: item game files', url: urls.gameItems },
      { label: 'CommunityDragon: champion game files', url: `${CD}/${patch}/game/data/characters/` },
    ],
    overrides: [...overrides],
  },
  rules,
  champions,
  items,
};
assertSnapshot(snapshot);

// --- change report against the previous tracked patch ---
function diff(before: Snapshot, after: Snapshot): string {
  const flat = (o: object, prefix = ''): Record<string, string> =>
    Object.entries(o).reduce<Record<string, string>>((acc, [k, v]) => {
      if (k === 'id' || k === 'name') return acc;
      return v && typeof v === 'object' && !Array.isArray(v)
        ? { ...acc, ...flat(v, `${prefix}${k}.`) }
        : { ...acc, [prefix + k]: Array.isArray(v) ? v.join(', ') || 'none' : String(v) };
    }, {});
  const section = (title: string, a: (Champion | Item)[], b: (Champion | Item)[]) => {
    const lines: string[] = [];
    const old = new Map(a.map((x) => [x.id, x]));
    for (const now of b) {
      const was = old.get(now.id);
      old.delete(now.id);
      if (!was) { lines.push(`- **${now.name}**: added`); continue; }
      const [p, q] = [flat(was), flat(now)];
      for (const k of new Set([...Object.keys(p), ...Object.keys(q)])) if (p[k] !== q[k]) lines.push(`- **${now.name}** ${k}: ${p[k] ?? 'none'} → ${q[k] ?? 'none'}`);
    }
    for (const gone of old.values()) lines.push(`- **${gone.name}**: removed`);
    return `## ${title}\n\n${lines.join('\n') || 'No tracked changes.'}\n`;
  };
  return `# ${before.meta.patch} → ${after.meta.patch}\n\nGenerated by \`npm run data:update\`. Covers tracked stats only; read the patch notes for mechanics.\n\n${section('Items', before.items, after.items)}\n${section('Champions', before.champions, after.champions)}`;
}
mkdirSync(new URL(`${patch}/`, ROOT), { recursive: true });
let report = `# ${patch}\n\nFirst tracked patch; nothing to compare with.\n`;
if (previous) {
  const before: Snapshot = { meta: load(`${previous}/meta.json`), rules: load(`${previous}/rules.json`), champions: load(`${previous}/champions.json`), items: load(`${previous}/items.json`) };
  report = diff(before, snapshot);
}
for (const part of ['meta', 'rules', 'champions', 'items'] as const) save(`${patch}/${part}.json`, snapshot[part]);
writeFileSync(new URL(`${patch}/CHANGES.md`, ROOT), report);
index.patches = [...new Set([...index.patches, patch])].sort(comparePatch);
save('index.json', index);

console.log(`Saved ${champions.length} champions and ${items.length} items.\n\n${report}`);
if (rules.review.status !== 'reviewed') console.log(`Next: check public/data/${patch}/rules.json against the patch notes, set review.status to "reviewed", then set "default" in index.json to "${patch}".`);
