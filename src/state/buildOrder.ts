import type { Snapshot } from '../data/schema';
import { GOLD_STEP, ORDER_SLOTS, searchOrders } from '../engine/order';
import type { OrderSearch, Stage } from '../engine/order';
import { ORDER_BOOTS, ORDER_POOL, TARGET_PRESETS } from '../scenarios/scenario';
import type { Scenario } from '../scenarios/scenario';
import { resolveAttacker, resolveOption, resolveTarget } from './resolve';

/** Gold after boots at which targets own the bonus health and armor shown for them. */
const FULL_BONUS_AT = 11_000;
const MAX_BONUS = 1.35;
/** Sets the pace when prices are ignored: levels and target items still have to grow with the build. */
export const TYPICAL_PRICE = 3000;

/** Level 6 when boots are done, then 3 levels per 4,000 gold, up to 18. A pace, not a measurement. */
export const levelAt = (gold: number) => Math.min(18, Math.round(6 + (gold * 0.75) / 1000));

export type OrderInput = Pick<Scenario, 'mode' | 'attacker' | 'target' | 'overrides' | 'order'>;

export const orderPool = (snap: Snapshot) => ORDER_POOL.filter((id) => snap.items.some((i) => i.id === id));

export function findOrders(input: OrderInput, snap: Snapshot): OrderSearch {
  const scenario = input as Scenario;
  const { targets, gold, goal, enemies, without } = input.order;
  // Mayhem players often take vamp or defensive boots, which add no damage.
  const boots = input.mode === 'rift' && snap.items.some((i) => i.id === ORDER_BOOTS) ? [ORDER_BOOTS] : [];
  const mix = TARGET_PRESETS[input.mode].map((p) => p.target);
  const stages: Stage[] = Array.from({ length: gold === null ? ORDER_SLOTS : Math.ceil(gold / GOLD_STEP) }, (_, step) => {
    const [from, middle] = gold === null ? [(step + 1) * TYPICAL_PRICE, (step + 1.5) * TYPICAL_PRICE] : [step * GOLD_STEP, (step + 0.5) * GOLD_STEP];
    const level = levelAt(from);
    const share = Math.min(MAX_BONUS, middle / FULL_BONUS_AT);
    return {
      // Her W follows the level here, since one fixed rank cannot fit the whole game.
      attacker: resolveAttacker({ ...scenario, attacker: { ...input.attacker, level, build: boots, wRank: null } }, snap),
      targets: (targets === 'mix' ? mix : [input.target]).map((t) =>
        resolveTarget({ ...input.target, ...t, level, bonusHealth: t.bonusHealth * share, bonusArmor: t.bonusArmor * share }, snap),
      ),
    };
  });
  const pool = orderPool(snap).filter((id) => !without.includes(id)).map((id) => resolveOption(id, scenario, snap));
  return searchOrders({ pool, stages, gold, goal, enemies, rules: snap.rules });
}
