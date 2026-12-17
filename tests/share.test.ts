import { describe, expect, it } from 'vitest';
import { counterexample, defaultScenario, ORDER_POOL, SQUISHY_TEAM, TARGET_PRESETS } from '../src/scenarios/scenario';
import type { Scenario } from '../src/scenarios/scenario';
import { decode, encode, LIMITS } from '../src/state/share';
import { resolveAttacker, resolveOption, resolveTarget } from '../src/state/resolve';
import { compare, winners } from '../src/engine/compare';
import { MODES } from '../src/data/modes';
import { snap } from './fixtures';

const base = defaultScenario('16.24', 'rift');
const mayhem = defaultScenario('16.24');
const from = (s: string) => decode(new URLSearchParams(s), snap);

describe('share links', () => {
  it('restores the default and a fully edited scenario exactly', () => {
    const edited: Scenario = {
      patch: '16.24',
      mode: 'rift',
      attacker: { id: 'custom', level: 9, range: 'melee', wRank: null, build: ['3153', '3031'], extra: { ad: 12.5, attackSpeed: 0.35, critChance: 0.1 }, custom: { ad: 88, attackSpeed: 0.65 } },
      target: { id: 'custom', level: 20, bonusHealth: -150, bonusArmor: 35, custom: { health: 12000, armor: 140 } },
      nearby: 1,
      candidates: ['raw', '3036'],
      raw: { ad: 65, attackSpeed: 0.2, critChance: 0.25, cost: 3100 },
      overrides: { '3036': { armorPen: 0.4, giantSlayer: 0 }, '3153': { onHit: 0.12, cost: 3000 } },
      goldMode: 'gold',
      metric: 'dps',
      pair: ['raw', '3153'],
      order: { targets: 'mine', goal: 'total', enemies: 3, gold: 25_000, without: ['3046', '3072'] },
    };
    for (const s of [base, mayhem, edited, { ...mayhem, order: { ...mayhem.order, gold: 12_000 } }, { ...base, order: { ...base.order, gold: null } }]) expect(from(encode(s).toString())).toEqual({ scenario: s, warnings: [] });
  });
  it('always pins the patch', () => expect(encode(base).get('p')).toBe('16.24'));
  it('opens the default without parameters', () => expect(from('')).toEqual({ scenario: mayhem, warnings: [] }));
  it('keeps links short enough for one chat message', () => {
    const ids = snap.items.map((i) => i.id);
    const edits = { ad: 123.4567, attackSpeed: 0.1234, critChance: 0.1234, critDamage: 0.1234, armorPen: 0.1234, lethality: 12.3456, onHit: 0.1234, giantSlayer: 0.1234, cost: 3210 };
    const s: Scenario = { ...base, attacker: { ...base.attacker, id: 'custom', wRank: 5, build: ids.slice(0, 5), extra: { ad: 123.4567, attackSpeed: 1.2345, critChance: 0.1234 } }, target: { ...base.target, id: 'custom', bonusHealth: 12345.6789, bonusArmor: 123.4567 }, candidates: ids.slice(0, 8), order: { targets: 'mine', goal: 'total', enemies: 3, gold: null, without: ORDER_POOL.slice(1) } };
    expect(encode(s).toString().length).toBeLessThan(400);
    expect(encode({ ...s, overrides: Object.fromEntries(s.candidates.map((id) => [id, edits])) }).toString().length).toBeLessThan(1900);
  });
  it('reads links without a mode as Summoner’s Rift', () => expect(from('v=1&a=Jinx').scenario).toMatchObject({ mode: 'rift', order: { gold: 18_000 }, target: { id: 'Jinx' } }));
  it('drops items the mode does not sell', () => {
    const r = from('v=1&mo=mayhem&c=3026.3153');
    expect(r.scenario.candidates).toEqual(['3153']);
    expect(r.warnings).toHaveLength(1);
  });
  it('explains old or missing link formats', () => {
    for (const q of ['v=0&a=Jinx', 'a=Jinx']) {
      const r = from(q);
      expect(r.scenario).toEqual(mayhem);
      expect(r.warnings).toHaveLength(1);
    }
  });
  it('repairs invalid input and says so', () => {
    const r = from('v=1&a=Jhin&al=99&t=<script>&tb=abc_-9999999&c=99999&ab=3036.3033.3036&m=nope&o=3036-evil-1_3153-onHit-9&ax=NaN_Infinity_');
    expect(r.scenario.attacker).toMatchObject({ id: base.attacker.id, level: 20, build: ['3036'], extra: { ad: 0, attackSpeed: 0, critChance: 0 } });
    expect(r.scenario.target).toMatchObject({ id: 'Jinx', bonusHealth: 0, bonusArmor: LIMITS.bonusArmor[0] });
    expect(r.scenario).toMatchObject({ candidates: base.candidates, metric: 'ttk', overrides: { '3153': { onHit: 1 } } });
    expect(r.warnings.length).toBeGreaterThanOrEqual(10);
  });
});

const fastest = (s: Scenario) => winners(compare(resolveAttacker(s, snap), resolveTarget(s.target, snap), s.candidates.map((k) => resolveOption(k, s, snap)), snap.rules).options, 'ttk');

describe('scenarios', () => {
  it('backs up the claims made on the page', () => {
    const duel = (s: Scenario) => fastest({ ...s, candidates: ['3036', '3153'] });
    for (const mode of MODES) {
      expect(duel(defaultScenario('16.24', mode)), mode).toEqual(['3036']);
      expect(duel(counterexample('16.24', mode)), mode).toEqual(['3153']);
    }
  });
  it('resolves every preset and the squishy team', () => {
    for (const p of Object.values(TARGET_PRESETS).flat()) expect(resolveTarget({ ...base.target, ...p.target }, snap).maxHealth).toBeGreaterThan(1000);
    for (const id of SQUISHY_TEAM) expect(resolveTarget({ ...base.target, id }, snap).armor).toBeGreaterThan(50);
  });
  it('follows Vayne’s level for her W unless a rank is set, and shares the choice', () => {
    const vayne = (level: number, wRank: number | null): Scenario => ({ ...base, attacker: { ...base.attacker, id: 'Vayne', level, wRank } });
    const share = (s: Scenario) => resolveAttacker(s, snap).trueHit?.share;
    expect([1, 2, 8, 13, 18].map((l) => share(vayne(l, null)))).toEqual([undefined, 0.04, 0.055, 0.1, 0.1]);
    expect(share(vayne(9, 5))).toBe(0.1);
    expect(share(vayne(5, 5))).toBe(0.07);
    expect(share(base)).toBeUndefined();
    expect(decode(encode(vayne(9, 5)), snap).scenario).toEqual(vayne(9, 5));
  });
  it('keeps typed health below the natural value from counting as bonus health', () => {
    expect(resolveTarget({ ...base.target, bonusHealth: -500 }, snap).bonusHealth).toBe(-500);
    expect(resolveTarget({ ...base.target, bonusHealth: -20000 }, snap).maxHealth).toBe(1);
  });
  it('applies edited values to candidates and to the existing build', () => {
    const s: Scenario = { ...base, attacker: { ...base.attacker, build: ['3153'] }, overrides: { '3153': { onHit: 0.2, ad: 1 } } };
    expect(resolveOption('3153', s, snap)).toMatchObject({ stats: { ad: 1 }, passives: { currentHealthOnHit: { ranged: 0.2, melee: 0.2 } } });
    expect(resolveAttacker(s, snap).build[0].stats.ad).toBe(1);
  });
});
