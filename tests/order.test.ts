import { describe, expect, it } from 'vitest';
import { searchOrders } from '../src/engine/order';
import type { Stage } from '../src/engine/order';
import { rawPurchase } from '../src/engine/compare';
import type { Purchase } from '../src/engine/items';
import { defaultScenario, ORDER_POOL } from '../src/scenarios/scenario';
import type { Scenario } from '../src/scenarios/scenario';
import { missingDamage } from '../src/data/support';
import { findOrders, levelAt } from '../src/state/buildOrder';
import { attacker, rules, snap } from './fixtures';

const stat = (key: string, ad: number, cost: number, groups: string[] = []): Purchase => ({ ...rawPurchase({ ad }, cost), key, groups });
/** 100 attack damage at one attack per second against no armor, so DPS is 100 plus the items' attack damage. */
const stages: Stage[] = Array.from({ length: 10 }, () => ({
  attacker: { ...attacker('Caitlyn', 1, []), ad: 100, baseAttackSpeed: 1, levelAttackSpeed: 0 },
  targets: [{ maxHealth: 1000, bonusHealth: 0, armor: 0 }],
}));
const search = (pool: Purchase[], goal: 'stage' | 'total' = 'total', gold: number | null = 10_000) => searchOrders({ pool, stages, gold, goal, rules });

describe('build order search', () => {
  it('scores an order by damage over the gold spent owning each item', () => {
    const { orders, searched } = search([stat('a', 100, 2000), stat('b', 50, 4000)]);
    expect(searched).toBe(2);
    expect(orders[0].keys).toEqual(['a', 'b']);
    // a then b: 2 x 100 + 4 x 200 + 4 x 250 = 2000. b then a: 4 x 100 + 2 x 150 + 4 x 250 = 1700.
    expect(orders[0].behind).toBe(0);
    expect(orders[1].behind).toBeCloseTo(1 - 1700 / 2000, 10);
  });
  it('weighs ratios instead of damage for every stage', () => {
    const { orders } = search([stat('a', 100, 2000), stat('b', 50, 4000)], 'stage');
    const log = (parts: [number, number][]) => parts.reduce((sum, [steps, dps]) => sum + steps * Math.log(dps), 0) / 10;
    expect(orders[1].behind).toBeCloseTo(1 - Math.exp(log([[4, 100], [2, 150], [4, 250]]) - log([[2, 100], [4, 200], [4, 250]])), 10);
  });
  it('buys the cheaper of two equal items first', () => expect(search([stat('dear', 50, 4000), stat('cheap', 50, 2000)]).orders[0].keys).toEqual(['cheap', 'dear']));
  it('stops when the gold runs out, without listing items that never arrive', () => {
    const { orders } = search([stat('a', 100, 2000), stat('b', 50, 4000), stat('c', 10, 5000)]);
    expect(orders.map((o) => o.keys.join()).sort()).toEqual(['a,b', 'a,c', 'b,a', 'b,c', 'c,a', 'c,b']);
    expect(search([stat('a', 100, 20_000)]).orders).toEqual([]);
  });
  it('gives every item one equal stage when gold is ignored', () => {
    const { orders } = searchOrders({ pool: [stat('cheap', 50, 1000), stat('dear', 60, 9000)], stages: stages.slice(0, 2), gold: null, goal: 'total', rules });
    expect(orders.map((o) => o.keys)).toEqual([['dear', 'cheap'], ['cheap', 'dear']]);
    // 160 + 210 against 150 + 210.
    expect(orders[1].behind).toBeCloseTo(1 - 360 / 370, 10);
  });
  it('never owns two items from one group', () => {
    const { orders } = search([stat('a', 100, 2000, ['g']), stat('b', 50, 2000, ['g']), stat('c', 10, 2000)]);
    expect(orders.some((o) => o.keys.includes('a') && o.keys.includes('b'))).toBe(false);
  });
});

describe('build order finder', () => {
  const base = defaultScenario('16.24', 'rift');
  const find = (order: Partial<Scenario['order']> = {}, more: Partial<Scenario> = {}) => findOrders({ ...base, ...more, order: { ...base.order, ...order } }, snap);
  it('only offers items whose damage is fully simulated', () => {
    for (const id of ORDER_POOL) expect(missingDamage(snap.items.find((i) => i.id === id)!), id).toBeNull();
  });
  it('tries all 55,440 orders and opens with Yun Tal and Kraken on 16.24', () => {
    const { searched, orders } = find();
    expect(searched).toBe(11 * 10 * 9 * 8 * 7);
    expect(orders[0].keys).toEqual(['3032', '6672', '3036', '3031', '3046']);
  });
  it('leaves out what is switched off', () => expect(find({ without: ['3032'] }).orders.every((o) => !o.keys.includes('3032'))).toBe(true));
  it('ignores the level, build and target that the finder says it does not use', () => {
    const other = find({}, { attacker: { ...base.attacker, level: 3, build: ['3153'] }, target: { ...base.target, id: 'Sion', bonusHealth: 9000 } });
    expect(other.orders[0]).toEqual(find().orders[0]);
  });
  it('follows your own target when asked', () => {
    const mine = find({ targets: 'mine' }, { target: { ...base.target, id: 'Chogath', bonusHealth: 6000, bonusArmor: 100 } });
    expect(mine.orders[0].keys.slice(0, 3)).toContain('3153');
  });
  it('reaches level 18 at 16,000 gold', () => expect([0, 8000, 16_000, 30_000].map(levelAt)).toEqual([6, 12, 18, 18]));
});
