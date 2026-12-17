import { describe, expect, it } from 'vitest';
import { assertSnapshot } from '../src/data/schema';
import { PARTLY_SIMULATED, UNSUPPORTED_ATTACKERS } from '../src/data/support';
import { forMode } from '../src/data/modes';
import { ORDER_BOOTS, ORDER_POOL } from '../src/scenarios/scenario';
import { index, loadSnapshot } from './fixtures';

describe.each(index.patches)('snapshot %s', (patch) => {
  const s = loadSnapshot(patch);
  it('is valid and labelled with its patch', () => {
    expect(() => assertSnapshot(s)).not.toThrow();
    expect(s.meta.patch).toBe(patch);
  });
  it('has the featured items with their passives', () => {
    const get = (id: string) => s.items.find((i) => i.id === id)!;
    expect(get('3036').passives.giantSlayer).toBeDefined();
    expect(get('3153').passives.currentHealthOnHit).toBeDefined();
    expect(get('6672').passives.nthAttack).toEqual({ every: 3, damage: 150, perLevel: 5, fromLevel: 9, ranged: 0.8, maxMultiplier: 1.75 });
    expect(get('3032').stats.critChance).toBe(0.25);
    expect(get('3032').passives.flurry).toEqual({ attackSpeed: 0.3, duration: 6, cooldown: 30, perAttack: 1, perCrit: 2 });
    expect(get('3033').stats.armorPen).toBeGreaterThan(0);
    expect(get('3031').stats.critDamage).toBeGreaterThan(0);
  });
  it('has Mayhem’s own values', () => {
    const mayhem = forMode(s, 'mayhem');
    const get = (from: typeof s, id: string) => from.items.find((i) => i.id === id);
    expect(get(mayhem, '6672')!.passives.nthAttack!.ranged).toBe(1);
    expect(get(s, '6672')!.passives.nthAttack!.ranged).toBe(0.8);
    expect(get(mayhem, '3153')!.passives).toEqual(get(s, '3153')!.passives);
    expect(get(mayhem, '3026')).toBeUndefined();
    for (const id of [...ORDER_POOL, ORDER_BOOTS]) expect(get(mayhem, id), id).toBeDefined();
  });
  it('knows every partly simulated attacker, none of them excluded', () => {
    for (const id of Object.keys(PARTLY_SIMULATED)) {
      expect(s.champions.some((c) => c.id === id), id).toBe(true);
      expect(id in UNSUPPORTED_ATTACKERS, id).toBe(false);
    }
    expect('Tristana' in PARTLY_SIMULATED).toBe(false);
  });
  it('has the ranks of Vayne’s W and nobody else’s', () => {
    const found = s.champions.filter((c) => c.trueDamageHit);
    expect(found.map((c) => c.id)).toEqual(['Vayne']);
    expect(found[0].trueDamageHit).toEqual({ every: 3, share: [0.04, 0.055, 0.07, 0.085, 0.1], minimum: [40, 55, 70, 85, 100] });
  });
  it('knows every excluded attacker', () => {
    for (const id of Object.keys(UNSUPPORTED_ATTACKERS)) expect(s.champions.some((c) => c.id === id), id).toBe(true);
  });
});

it('only offers a reviewed patch by default', () => {
  expect(loadSnapshot(index.default).rules.review.status).toBe('reviewed');
});
