import { describe, expect, it } from 'vitest';
import { counterexample, defaultScenario, SQUISHY_TEAM, TARGET_PRESETS } from '../src/scenarios/scenario';
import type { Scenario } from '../src/scenarios/scenario';
import { decode, encode, LIMITS } from '../src/state/share';
import { resolveAttacker, resolveOption, resolveTarget } from '../src/state/resolve';
import { compare, winners } from '../src/engine/compare';
import { snap } from './fixtures';

const base = defaultScenario('16.24');
const from = (s: string) => decode(new URLSearchParams(s), snap);

describe('share links', () => {
  it('restores the default and a fully edited scenario exactly', () => {
    const edited: Scenario = {
      patch: '16.24',
      attacker: { id: 'custom', level: 9, range: 'melee', build: ['3153', '3031'], extra: { ad: 12.5, attackSpeed: 0.35, critChance: 0.1 }, custom: { ad: 88, attackSpeed: 0.65 } },
      target: { id: 'custom', level: 20, bonusHealth: -150, bonusArmor: 35, custom: { health: 12000, armor: 140 } },
      candidates: ['raw', '3036'],
      raw: { ad: 65, attackSpeed: 0.2, critChance: 0.25, cost: 3100 },
      overrides: { '3036': { armorPen: 0.4, giantSlayer: 0 }, '3153': { onHit: 0.12, cost: 3000 } },
      goldMode: 'gold',
      metric: 'dps',
      pair: ['raw', '3153'],
    };
    for (const s of [base, edited]) expect(from(encode(s).toString())).toEqual({ scenario: s, warnings: [] });
  });
  it('always pins the patch', () => expect(encode(base).get('p')).toBe('16.24'));
  it('opens the default without parameters', () => expect(from('')).toEqual({ scenario: base, warnings: [] }));
  it('explains old or missing link formats', () => {
    for (const q of ['v=0&a=Jinx', 'a=Jinx']) {
      const r = from(q);
      expect(r.scenario).toEqual(base);
      expect(r.warnings).toHaveLength(1);
    }
  });
  it('repairs invalid input and says so', () => {
    const r = from('v=1&a=Jhin&al=99&t=<script>&tb=abc_-9999999&c=99999&ab=3036.3033.3036&m=nope&o=3036-evil-1_3153-onHit-9&ax=NaN_Infinity_');
    expect(r.scenario.attacker).toMatchObject({ id: 'Caitlyn', level: 20, build: ['3036'], extra: { ad: 0, attackSpeed: 0, critChance: 0 } });
    expect(r.scenario.target).toMatchObject({ id: 'Jinx', bonusHealth: 0, bonusArmor: LIMITS.bonusArmor[0] });
    expect(r.scenario).toMatchObject({ candidates: base.candidates, metric: 'ttk', overrides: { '3153': { onHit: 1 } } });
    expect(r.warnings.length).toBeGreaterThanOrEqual(10);
  });
});

const fastest = (s: Scenario) => winners(compare(resolveAttacker(s, snap), resolveTarget(s.target, snap), s.candidates.map((k) => resolveOption(k, s, snap)), snap.rules).options, 'ttk');

describe('scenarios', () => {
  it('backs up the claims made on the page', () => {
    expect(fastest(base)).toContain('3036');
    expect(fastest(base)).not.toContain('3153');
    expect(fastest(counterexample('16.24'))).toEqual(['3153']);
  });
  it('resolves every preset and the squishy team', () => {
    for (const p of TARGET_PRESETS) expect(resolveTarget({ ...base.target, ...p.target }, snap).maxHealth).toBeGreaterThan(1000);
    for (const id of SQUISHY_TEAM) expect(resolveTarget({ ...base.target, id }, snap).armor).toBeGreaterThan(50);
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
