import { forMode, MODES } from '../data/modes';
import type { Snapshot } from '../data/schema';
import { UNSUPPORTED_ATTACKERS } from '../data/support';
import { RAW_KEY } from '../engine/compare';
import { purchaseConflict, toPurchase } from '../engine/items';
import { MAX_LEVEL } from '../engine/stats';
import { CUSTOM, DEFAULT_GOLD, defaultScenario, MAX_BUILD, MAX_CANDIDATES, MAX_NEARBY, ORDER_POOL } from '../scenarios/scenario';
import type { OverrideField, Overrides, Scenario } from '../scenarios/scenario';

export const LINK_VERSION = 1;

/** Allowed range of every number, for both typed and shared values. */
export const LIMITS = {
  level: [1, MAX_LEVEL],
  wRank: [0, 5],
  ad: [0, 5000],
  attackSpeed: [0, 10],
  baseAttackSpeed: [0.1, 5],
  critChance: [0, 1],
  critDamage: [0, 5],
  armorPen: [0, 1],
  lethality: [0, 500],
  onHit: [0, 1],
  giantSlayer: [0, 5],
  cost: [0, 100_000],
  health: [1, 1_000_000],
  bonusHealth: [-20_000, 1_000_000],
  armor: [0, 10_000],
  bonusArmor: [-1000, 10_000],
  orderGold: [4000, 30_000],
  nearby: [0, MAX_NEARBY],
  enemies: [1, MAX_NEARBY + 1],
} as const satisfies Record<string, readonly [number, number]>;

const OVERRIDE_FIELDS: OverrideField[] = ['ad', 'attackSpeed', 'critChance', 'critDamage', 'armorPen', 'lethality', 'onHit', 'giantSlayer', 'cost'];
const fmt = (n: number) => String(Math.round(n * 1e4) / 1e4);

export function encode(s: Scenario): URLSearchParams {
  const { attacker: a, target: t } = s;
  const p = new URLSearchParams({
    v: String(LINK_VERSION),
    p: s.patch,
    mo: s.mode,
    a: a.id,
    al: String(a.level),
    ar: a.range,
    ab: a.build.join('.'),
    ax: [a.extra.ad, a.extra.attackSpeed, a.extra.critChance].map(fmt).join('_'),
    t: t.id,
    tl: String(t.level),
    tb: [t.bonusHealth, t.bonusArmor].map(fmt).join('_'),
    n: String(s.nearby),
    c: s.candidates.join('.'),
    r: [s.raw.ad, s.raw.attackSpeed, s.raw.critChance, s.raw.cost].map(fmt).join('_'),
    g: s.goldMode,
    m: s.metric,
    h: s.pair.join('.'),
  });
  if (a.wRank !== null) p.set('aw', String(a.wRank));
  if (a.id === CUSTOM) p.set('ac', [a.custom.ad, a.custom.attackSpeed].map(fmt).join('_'));
  if (t.id === CUSTOM) p.set('tc', [t.custom.health, t.custom.armor].map(fmt).join('_'));
  const plain = defaultScenario(s.patch, s.mode).order;
  if (s.order.targets !== plain.targets) p.set('bt', s.order.targets);
  if (s.order.goal !== plain.goal) p.set('bg', s.order.goal);
  if (s.order.enemies !== plain.enemies) p.set('be', String(s.order.enemies));
  if (s.order.gold !== plain.gold) p.set('bn', s.order.gold === null ? 'any' : String(s.order.gold));
  if (s.order.without.length) p.set('bx', s.order.without.join('.'));
  const o = Object.entries(s.overrides)
    .flatMap(([id, fields]) => Object.entries(fields).map(([k, v]) => `${id}-${k}-${fmt(v)}`))
    .join('_');
  if (o) p.set('o', o);
  return p;
}

/** Rebuilds a scenario from a link. Anything unusable falls back to the default and is reported. */
export function decode(p: URLSearchParams, stored: Snapshot): { scenario: Scenario; warnings: string[] } {
  let d = defaultScenario(stored.meta.patch);
  const warnings: string[] = [];
  if ([...p.keys()].length === 0) return { scenario: d, warnings };
  if (p.get('v') !== String(LINK_VERSION)) {
    return { scenario: d, warnings: [`This link uses format "${p.get('v') ?? 'none'}", which this version cannot read. Showing the default comparison.`] };
  }
  // Links without a mode are from before Mayhem had its own values.
  const wantedMode = p.get('mo') ?? 'rift';
  const mode = MODES.find((m) => m === wantedMode) ?? d.mode;
  if (mode !== wantedMode) warnings.push(`"${wantedMode.slice(0, 20)}" is not a known mode, using ARAM: Mayhem`);
  d = defaultScenario(stored.meta.patch, mode);
  const snap = forMode(stored, mode);
  const number = (raw: string | undefined, limit: readonly [number, number], fallback: number, what: string): number => {
    if (raw === undefined) return fallback;
    const n = raw.trim() === '' ? NaN : Number(raw);
    if (!Number.isFinite(n)) {
      warnings.push(`${what}: "${raw.slice(0, 20)}" is not a number, using ${fmt(fallback)}`);
      return fallback;
    }
    const clamped = Math.min(limit[1], Math.max(limit[0], n));
    if (clamped !== n) warnings.push(`${what}: ${fmt(n)} is out of range, using ${fmt(clamped)}`);
    return clamped;
  };
  const list = (key: string) => p.get(key)?.split('_') ?? [];
  const choice = <T extends string>(key: string, allowed: readonly T[], fallback: T): T => {
    const v = p.get(key);
    if (v === null || (allowed as readonly string[]).includes(v)) return (v as T) ?? fallback;
    warnings.push(`"${v.slice(0, 20)}" is not a valid choice, using ${fallback}`);
    return fallback;
  };
  const champion = (key: string, fallback: string, attacker: boolean): string => {
    const v = p.get(key);
    if (v === null) return fallback;
    const usable = v === CUSTOM || (snap.champions.some((c) => c.id === v) && !(attacker && v in UNSUPPORTED_ATTACKERS));
    if (!usable) warnings.push(`Champion "${v.slice(0, 20)}" cannot be used here, using ${fallback}`);
    return usable ? v : fallback;
  };
  const items = (key: string, fallback: string[], max: number, allowRaw: boolean): string[] => {
    const v = p.get(key);
    if (v === null) return fallback;
    const ids = [...new Set(v.split('.').filter(Boolean))];
    const known = ids.filter((id) => (allowRaw && id === RAW_KEY) || snap.items.some((i) => i.id === id));
    if (known.length < ids.length) warnings.push(`${ids.length - known.length} item(s) in the link are not sold in this mode on patch ${snap.meta.patch}`);
    return known.slice(0, max);
  };

  const build: string[] = [];
  for (const id of items('ab', d.attacker.build, MAX_BUILD, false)) {
    const get = (x: string) => toPurchase(snap.items.find((i) => i.id === x)!);
    const conflict = purchaseConflict(get(id), build.map(get));
    if (conflict) warnings.push(`${get(id).name} was left out of the build. ${conflict}`);
    else build.push(id);
  }
  const overrides: Overrides = {};
  for (const part of list('o')) {
    const m = /^(\w+)-(\w+)-(.+)$/.exec(part);
    const field = OVERRIDE_FIELDS.find((f) => f === m?.[2]);
    if (!m || !field || !snap.items.some((i) => i.id === m[1])) {
      warnings.push(`Edited item value "${part.slice(0, 30)}" was ignored`);
      continue;
    }
    overrides[m[1]] = { ...overrides[m[1]], [field]: number(m[3], LIMITS[field], 0, `Edited ${field}`) };
  }
  const [xAd, xAs, xCrit] = list('ax');
  const [cAd, cAs] = list('ac');
  const [bHp, bAr] = list('tb');
  const [cHp, cAr] = list('tc');
  const [rAd, rAs, rCrit, rCost] = list('r');
  const candidates = items('c', d.candidates, MAX_CANDIDATES, true);
  const pair = items('h', d.pair, 2, true);
  const scenario: Scenario = {
    patch: snap.meta.patch,
    mode,
    attacker: {
      id: champion('a', d.attacker.id, true),
      level: Math.round(number(p.get('al') ?? undefined, LIMITS.level, d.attacker.level, 'Attacker level')),
      range: choice('ar', ['auto', 'ranged', 'melee'], 'auto'),
      wRank: p.has('aw') ? Math.round(number(p.get('aw')!, LIMITS.wRank, 0, 'W rank')) : null,
      build,
      extra: {
        ad: number(xAd, LIMITS.ad, 0, 'Extra attack damage'),
        attackSpeed: number(xAs, LIMITS.attackSpeed, 0, 'Extra attack speed'),
        critChance: number(xCrit, LIMITS.critChance, 0, 'Extra crit chance'),
      },
      custom: {
        ad: number(cAd, LIMITS.ad, d.attacker.custom.ad, 'Custom attack damage'),
        attackSpeed: number(cAs, LIMITS.baseAttackSpeed, d.attacker.custom.attackSpeed, 'Custom attack speed'),
      },
    },
    target: {
      id: champion('t', d.target.id, false),
      level: Math.round(number(p.get('tl') ?? undefined, LIMITS.level, d.target.level, 'Target level')),
      bonusHealth: number(bHp, LIMITS.bonusHealth, 0, 'Bonus health'),
      bonusArmor: number(bAr, LIMITS.bonusArmor, 0, 'Bonus armor'),
      custom: {
        health: number(cHp, LIMITS.health, d.target.custom.health, 'Custom health'),
        armor: number(cAr, LIMITS.armor, d.target.custom.armor, 'Custom armor'),
      },
    },
    nearby: Math.round(number(p.get('n') ?? undefined, LIMITS.nearby, d.nearby, 'Nearby enemies')),
    candidates: candidates.length ? candidates : d.candidates,
    raw: {
      ad: number(rAd, LIMITS.ad, d.raw.ad, 'Raw attack damage'),
      attackSpeed: number(rAs, LIMITS.attackSpeed, d.raw.attackSpeed, 'Raw attack speed'),
      critChance: number(rCrit, LIMITS.critChance, d.raw.critChance, 'Raw crit chance'),
      cost: number(rCost, LIMITS.cost, d.raw.cost, 'Raw cost'),
    },
    overrides,
    goldMode: choice('g', ['slot', 'gold'], 'slot'),
    metric: choice('m', ['ttk', 'dps', 'hit'], 'ttk'),
    pair: pair.length === 2 ? [pair[0], pair[1]] : d.pair,
    order: {
      targets: choice('bt', ['mix', 'mine'], d.order.targets),
      goal: choice('bg', ['stage', 'total'], d.order.goal),
      enemies: Math.round(number(p.get('be') ?? undefined, LIMITS.enemies, d.order.enemies, 'Enemies in range')),
      gold: p.get('bn') === 'any' ? null : p.has('bn') ? Math.round(number(p.get('bn')!, LIMITS.orderGold, DEFAULT_GOLD, 'Gold after boots')) : d.order.gold,
      // At least one item has to stay.
      without: items('bx', [], ORDER_POOL.length, false).filter((id) => ORDER_POOL.includes(id)).slice(0, ORDER_POOL.length - 1),
    },
  };
  return { scenario, warnings };
}
