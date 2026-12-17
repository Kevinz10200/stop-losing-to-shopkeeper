import type { Rules } from '../data/schema';
import { fight, fightGroup } from './combat';
import { fightInput } from './compare';
import type { Attacker, Target } from './compare';
import { cannotBuy, combine, purchaseConflict } from './items';
import type { Purchase } from './items';

/** The fight as it stands while earning one step of gold. */
export interface Stage {
  /** Its build holds what is owned from the start, such as boots. */
  attacker: Attacker;
  targets: Target[];
}

/** `stage` averages ratios, so 10% more damage counts the same early and late. `total` averages damage itself. */
export type OrderGoal = 'stage' | 'total';

export const GOLD_STEP = 1000;
export const ORDER_SLOTS = 5;

export interface RankedOrder {
  keys: string[];
  /** How much worse than the best order, 0..1. */
  behind: number;
}

export interface OrderSearch {
  searched: number;
  /** Best first. */
  orders: RankedOrder[];
}

/**
 * Tries every order of up to ORDER_SLOTS items. Each item is bought once its full cost is saved, then counts until
 * `gold` runs out, so cheap items get their turn sooner. Unspent gold and components are worth nothing.
 * With `gold` null prices are ignored: stage n is the fight with n + 1 items, and every stage counts the same.
 */
export function searchOrders({ pool, stages, gold, goal, enemies = 1, rules }: { pool: Purchase[]; stages: Stage[]; gold: number | null; goal: OrderGoal; enemies?: number; rules: Rules }): OrderSearch {
  const end = gold === null ? stages.length : Math.min(gold / GOLD_STEP, stages.length);
  // Without prices each item takes one step, starting one early so the first is owned from stage 0.
  const start = gold === null ? -1 : 0;
  const cost = pool.map((p) => (gold === null ? 1 : p.cost / GOLD_STEP));
  const clashes = pool.map((p) => pool.reduce((mask, q, i) => (q !== p && purchaseConflict(q, [p]) ? mask | (1 << i) : mask), 0));
  const owned = pool.map((p) => cannotBuy(p, stages[0].attacker.build, stages[0].attacker.ranged) !== null);

  // Damage depends on which items are owned, not on their order, so each set is simulated once per stage.
  const memo = new Map<number, number>();
  const value = (set: number, step: number): number => {
    const key = set * stages.length + step;
    let v = memo.get(key);
    if (v === undefined) {
      const { attacker, targets } = stages[step];
      const loadout = combine([...attacker.build, ...pool.filter((_, i) => set & (1 << i))], attacker.ranged);
      const dps = targets.map((t) => {
        const input = fightInput(attacker, loadout, t, rules);
        return (enemies > 1 ? fightGroup(input, enemies) : fight(input, false)).sustainedDps;
      });
      v = dps.reduce((sum, d) => sum + (goal === 'stage' ? Math.log(Math.max(d, 1e-9)) : d), 0) / targets.length;
      memo.set(key, v);
    }
    return v;
  };
  const between = (set: number, from: number, to: number): number => {
    let sum = 0;
    for (let step = Math.max(0, Math.floor(from)); step < to; step++) sum += (Math.min(to, step + 1) - Math.max(from, step)) * value(set, step);
    return sum;
  };

  const found: { order: number[]; score: number }[] = [];
  const visit = (order: number[], set: number, blocked: number, at: number, score: number): void => {
    let next = false;
    if (order.length < ORDER_SLOTS) {
      for (let i = 0; i < pool.length; i++) {
        const buy = at + cost[i];
        if ((set | blocked) & (1 << i) || owned[i] || buy >= end) continue;
        next = true;
        visit([...order, i], set | (1 << i), blocked | clashes[i], buy, score + between(set, at, buy));
      }
    }
    if (!next && order.length > 0) found.push({ order, score: score + between(set, at, end) });
  };
  visit([], 0, 0, start, 0);
  found.sort((a, b) => b.score - a.score);

  const top = found[0]?.score ?? 0;
  const behind = (score: number) => (goal === 'stage' ? 1 - Math.exp((score - top) / end) : top > 0 ? 1 - score / top : 0);
  return { searched: found.length, orders: found.map((f) => ({ keys: f.order.map((i) => pool[i].key), behind: behind(f.score) })) };
}
