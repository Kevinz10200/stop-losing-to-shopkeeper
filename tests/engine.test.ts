import { describe, expect, it } from 'vitest';
import { effectiveArmor, physicalMultiplier } from '../src/engine/armor';
import { fight, MAX_ATTACKS } from '../src/engine/combat';
import type { FightInput } from '../src/engine/combat';
import { breakEven, compare, duel, fightInput, heatmap, metricValue, rawPurchase, retarget, winners } from '../src/engine/compare';
import { expectedCritMultiplier, hitDamage } from '../src/engine/damage';
import { combine, purchaseConflict } from '../src/engine/items';
import { attacksPerSecond, championAtLevel, growthUnits } from '../src/engine/stats';
import { attacker, BOTRK, champion, IE, item, LDR, MORTAL, PD, rules, target } from './fixtures';

const profile = (p = {}) => ({ ad: 100, critChance: 0, critMultiplier: 2, onHitCurrentHealth: 0, armorMultiplier: 1, bonusDamage: 0, ...p });
const input = (p: Partial<FightInput> = {}): FightInput => ({ profile: profile(), attacksPerSecond: 1, maxHealth: 1000, executeBelow: 0, ...p });

describe('level growth', () => {
  it('gives 0 units at level 1 and 17 at level 18', () => {
    expect(growthUnits(1, rules.growth)).toBe(0);
    expect(growthUnits(18, rules.growth)).toBeCloseTo(17, 10);
  });
  it('gives 72% of one unit for the first level-up', () => expect(growthUnits(2, rules.growth)).toBeCloseTo(0.72, 10));
  it('clamps levels to 1..20', () => {
    expect(growthUnits(-5, rules.growth)).toBe(0);
    expect(growthUnits(99, rules.growth)).toBe(growthUnits(20, rules.growth));
  });
  it('raises Jinx from 26 to 97.4 armor by level 18', () => {
    expect(championAtLevel(champion('Jinx'), 18, rules).armor).toBeCloseTo(26 + 4.2 * 17, 6);
  });
});

describe('armor', () => {
  it('maps 0, 100 and -100 armor to 1x, 0.5x and 1.5x damage', () => {
    expect(physicalMultiplier(0)).toBe(1);
    expect(physicalMultiplier(100)).toBe(0.5);
    expect(physicalMultiplier(-100)).toBe(1.5);
  });
  it('turns 35% penetration against 100 armor into 21.212% more damage', () => {
    const a = effectiveArmor(100, { percentPen: [0.35] });
    expect(a).toBeCloseTo(65, 10);
    expect(physicalMultiplier(a) / physicalMultiplier(100) - 1).toBeCloseTo(0.21212, 5);
  });
  it('applies flat reduction, percent reduction, percent pen, then flat pen', () => {
    expect(effectiveArmor(120, { flatReduction: 20, percentReduction: 0.3, percentPen: [0.35], flatPen: 10 })).toBeCloseTo(100 * 0.7 * 0.65 - 10, 10);
  });
  it('multiplies several penetration sources', () => expect(effectiveArmor(100, { percentPen: [0.3, 0.2] })).toBeCloseTo(56, 10));
  it('never takes armor below zero with penetration, only with flat reduction', () => {
    expect(effectiveArmor(5, { flatPen: 20 })).toBe(0);
    expect(effectiveArmor(10, { flatReduction: 30, percentPen: [0.5], flatPen: 10 })).toBe(-20);
  });
});

describe('one attack', () => {
  it('averages critical strikes and clamps the chance', () => {
    expect([0, 0.5, 1, 1.4, -1].map((c) => expectedCritMultiplier(c, 2))).toEqual([1, 1.5, 2, 2, 1]);
    expect(expectedCritMultiplier(1, 2.3)).toBeCloseTo(2.3, 10);
  });
  it('never crits the on-hit part, but applies armor to it', () => {
    const d = hitDamage(profile({ critChance: 1, onHitCurrentHealth: 0.06, armorMultiplier: 0.5 }), 1000);
    expect(d).toMatchObject({ attack: 50, crit: 50, onHit: 30, total: 130 });
  });
  it('raises attack and on-hit damage with Giant Slayer', () => {
    expect(hitDamage(profile({ onHitCurrentHealth: 0.1, bonusDamage: 0.15 }), 1000).total).toBeCloseTo(230, 10);
  });
  it('scales Giant Slayer with bonus health only, up to 1500', () => {
    const bonus = (bonusHealth: number) =>
      fightInput(attacker('Caitlyn', 16), combine([LDR], true), { maxHealth: 5000, bonusHealth, armor: 50 }, rules).profile.bonusDamage;
    expect(bonus(0)).toBe(0);
    expect(bonus(-200)).toBe(0);
    expect(bonus(750)).toBeCloseTo(0.075, 10);
    expect(bonus(9000)).toBeCloseTo(0.15, 10);
  });
  it('uses the ranged or melee Blade of the Ruined King value', () => {
    expect(combine([BOTRK], true).onHitCurrentHealth).toBe(0.06);
    expect(combine([BOTRK], false).onHitCurrentHealth).toBe(0.09);
  });
});

describe('attack speed', () => {
  it('scales bonuses by the ratio, not the base value', () => expect(attacksPerSecond(0.681, 0.625, 1, 3.003)).toBeCloseTo(1.306, 10));
  it('stops at the cap', () => expect(attacksPerSecond(0.7, 0.7, 10, 3.003)).toBe(3.003));
});

describe('fight', () => {
  it('lands the first attack at 0 s', () => {
    const r = fight(input({ attacksPerSecond: 2 }));
    expect(r).toMatchObject({ attacks: 10, timeToKill: 4.5, sustainedDps: 200, overkill: 0 });
  });
  it('handles one-hit kills', () => {
    const r = fight(input({ maxHealth: 50 }));
    expect(r).toMatchObject({ attacks: 1, timeToKill: 0, overkill: 50, averageHit: 100 });
    expect(r.sustainedDps).toBe(100);
  });
  it('shrinks current-health damage as health falls', () => {
    const on = fight(input({ profile: profile({ onHitCurrentHealth: 0.1 }) })).hits.map((h) => h.damage.onHit);
    expect(on.slice(0, 3).map((x) => Math.round(x * 100) / 100)).toEqual([100, 80, 62]);
  });
  it('executes below the threshold', () => {
    expect(fight(input({ maxHealth: 1040, executeBelow: 0.05 })).attacks).toBe(10);
    expect(fight(input({ maxHealth: 1040 })).attacks).toBe(11);
  });
  it('reports an unkillable target instead of looping', () => {
    expect(fight(input({ profile: profile({ ad: 0 }) }))).toMatchObject({ killed: false, timeToKill: Infinity });
    expect(fight(input({ attacksPerSecond: 0 })).killed).toBe(false);
    expect(fight(input({ maxHealth: 1e9 }))).toMatchObject({ killed: false, attacks: MAX_ATTACKS });
  });
  it('rejects invalid numbers', () => {
    expect(() => fight(input({ maxHealth: NaN }))).toThrow(RangeError);
    expect(() => fight(input({ maxHealth: 0 }))).toThrow(RangeError);
    expect(() => fight(input({ profile: profile({ ad: Infinity }) }))).toThrow(RangeError);
  });
  it('repeats exactly', () => {
    const run = () => compare(attacker('Caitlyn', 16), target('Jinx', 16), [LDR, BOTRK], rules);
    expect(run()).toEqual(run());
  });
  it('accounts for every point of health', () => {
    const r = fight(input({ maxHealth: 3333, profile: profile({ onHitCurrentHealth: 0.06, critChance: 0.5, armorMultiplier: 0.6 }) }));
    expect(r.hits.reduce((s, h) => s + h.damage.total, 0) - r.overkill).toBeCloseTo(3333, 6);
  });
});

describe('purchases', () => {
  it('blocks duplicates and a second Last Whisper item', () => {
    expect(purchaseConflict(BOTRK, [BOTRK])).toMatch(/already/);
    expect(purchaseConflict(MORTAL, [LDR])).toMatch(/together/);
    expect(purchaseConflict(BOTRK, [IE, PD])).toBeNull();
  });
  it('keeps conflicting options out of the winners', () => {
    const r = compare(attacker('Caitlyn', 16, [IE, MORTAL]), target('Jinx', 16), [LDR, BOTRK], rules);
    expect(winners(r.options, 'dps')).toEqual(['3153']);
  });
  it('gives the no-purchase baseline the build alone', () => {
    const { baseline } = compare(attacker('Caitlyn', 16, [IE]), target('Jinx', 16), [LDR], rules);
    expect(baseline.totalAd).toBeCloseTo(championAtLevel(champion('Caitlyn'), 16, rules).ad + 75, 10);
    expect(baseline).toMatchObject({ critChance: 0.25, critMultiplier: 2.3, dpsGain: 0 });
  });
  it('tops cheaper options up with attack damage in equal-gold mode', () => {
    const { options } = compare(attacker('Caitlyn', 16), target('Jinx', 16), [LDR, MORTAL], rules, 'gold');
    expect(options.map((o) => o.topUpAd)).toEqual([0, 300 / 35]);
    expect(options.map((o) => o.goldSpent)).toEqual([3300, 3300]);
  });
});

describe('winners on patch 16.24', () => {
  const build = [IE, PD];
  it('LDR beats BotRK against a bruiser with armor', () => {
    expect(winners(compare(attacker('Caitlyn', 16, build), target('Darius', 16, 900, 70), [LDR, BOTRK], rules).options, 'ttk')).toEqual(['3036']);
  });
  it('BotRK beats LDR for an attacker without crit against high health and little armor', () => {
    const t = { maxHealth: 4500, bonusHealth: 0, armor: 30 };
    expect(winners(compare(attacker('Caitlyn', 11, []), t, [LDR, BOTRK], rules).options, 'ttk')).toEqual(['3153']);
  });
  it('reports identical options as a tie', () => {
    const twin = { ...LDR, key: 'twin' };
    expect(winners(compare(attacker('Caitlyn', 16), target('Jinx', 16), [LDR, twin], rules).options, 'dps')).toEqual(['3036', 'twin']);
    expect(duel(Infinity, Infinity, 'ttk').winner).toBe(0);
  });
});

describe('heatmap and break-even', () => {
  const a = attacker('Caitlyn', 16, [IE]);
  const t = target('Jinx', 16);
  it.each(['ttk', 'dps', 'hit'] as const)('matches direct simulations for %s', (metric) => {
    const cells = heatmap(a, t, LDR, BOTRK, rules, metric, [1500, 4000], [0, 150]);
    for (const c of cells.flat()) {
      const { options } = compare(a, retarget(t, c.health, c.armor), [LDR, BOTRK], rules);
      expect([c.a, c.b]).toEqual(options.map((o) => metricValue(o.fight, metric)));
    }
  });
  it('finds the armor where the lead changes', () => {
    const raw = rawPurchase({ ad: 120 }, 0);
    const found = breakEven(a, t, LDR, raw, rules, 'armor', 0, 400);
    expect(found).toHaveLength(1);
    const lead = (armor: number) => {
      const { options } = compare(a, retarget(t, t.maxHealth, armor), [LDR, raw], rules);
      return Math.sign(options[0].fight.sustainedDps - options[1].fight.sustainedDps);
    };
    expect([lead(found[0].at - 1), lead(found[0].at + 1)]).toEqual([-1, 1]);
    expect(found[0].above).toBe(1);
  });
  it('reports no crossing when one option always leads', () => {
    expect(breakEven(a, t, item('3031'), rawPurchase({ ad: 1 }, 0), rules, 'armor', 0, 400)).toEqual([]);
  });
});
