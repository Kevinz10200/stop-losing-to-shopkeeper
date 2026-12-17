import { useDeferredValue, useMemo, useRef } from 'react';
import type { Snapshot } from '../data/schema';
import { itemName } from '../data/support';
import type { RankedOrder } from '../engine/order';
import { CUSTOM, DEFAULT_GOLD, MAX_NEARBY, TARGET_PRESETS } from '../scenarios/scenario';
import type { Scenario } from '../scenarios/scenario';
import { findOrders, levelAt, orderPool, TYPICAL_PRICE } from '../state/buildOrder';
import type { OrderInput } from '../state/buildOrder';
import { ORDER_SLOTS } from '../engine/order';
import { LIMITS } from '../state/share';
import { listText, n0, pct, shortName } from './format';
import { Icon } from './Icon';
import { NumberField, Section, Segmented } from './ui';

/** Below this the model cannot tell two orders apart. */
const CLOSE = 0.01;
const gap = (behind: number) => (behind === 0 ? 'Best' : behind < 0.0005 ? '<0.1%' : pct(behind, 1));

export function BuildOrder({ s, snap, targetName, onChange }: { s: Scenario; snap: Snapshot; targetName: string; onChange: (order: Scenario['order']) => void }) {
  const o = s.order;
  const set = (change: Partial<Scenario['order']>) => onChange({ ...o, ...change });
  const free = o.gold === null;
  // Switching prices off and on keeps the amount that was typed.
  const lastGold = useRef(DEFAULT_GOLD);
  const pool = orderPool(snap);
  const active = pool.filter((id) => !o.without.includes(id));
  const item = (id: string) => snap.items.find((i) => i.id === id)!;
  const name = (id: string) => shortName(id, itemName(item(id)));

  // The search takes a moment, so typing is never held up by it. Only what changes the answer is part of the key.
  const attacker: Scenario['attacker'] = { ...s.attacker, level: 1, build: [], wRank: null };
  const key = JSON.stringify({ patch: s.patch, mode: s.mode, attacker, target: o.targets === 'mine' ? s.target : null, overrides: s.overrides, order: o });
  const ready = useDeferredValue(key, '');
  const result = useMemo(() => {
    if (!ready) return null;
    const x = JSON.parse(ready) as { patch: string; mode: Scenario['mode']; attacker: Scenario['attacker']; target: Scenario['target'] | null; overrides: Scenario['overrides']; order: Scenario['order'] };
    if (x.patch !== snap.meta.patch) return null;
    const { searched, orders } = findOrders({ ...x, target: x.target ?? NO_TARGET } satisfies OrderInput, snap);
    return {
      searched,
      close: orders.filter((r) => r.behind < CLOSE).length,
      top: orders.slice(0, 5),
      byFirst: orderPool(snap).flatMap((id) => orders.find((r) => r.keys[0] === id) ?? []).sort((a, b) => a.behind - b.behind),
    };
  }, [ready, snap]);

  const who = s.attacker.id === CUSTOM ? 'the custom attacker' : snap.champions.find((c) => c.id === s.attacker.id)!.name;
  const best = result?.top[0];
  const spent = best?.keys.map((_, i) => best.keys.slice(0, i + 1).reduce((sum, id) => sum + (s.overrides[id]?.cost ?? item(id).cost), 0));
  const table = (title: string, rows: RankedOrder[]) => (
    <div className="scroll">
      <table className="orders">
        <caption>{title}</caption>
        <thead><tr><th scope="col">Order</th><th scope="col">Behind the best</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.keys.join()}>
              <th scope="row"><span className="chain">{r.keys.map((id) => <span key={id}><Icon id={id} snap={snap} size={22} />{name(id)}</span>)}</span></th>
              <td>{gap(r.behind)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <Section id="order-h" title="Best build order" intro={`Tries every order of five items for ${who}, ${s.mode === 'mayhem' ? 'with no damage from boots' : "after Berserker's Greaves"}. The level, owned items and options above are not used here.`}>
      <div className="controls order-controls">
        <Segmented label="Fight" value={o.targets} onChange={(targets) => set({ targets })} options={[{ value: 'mix', label: 'Mix of six targets' }, { value: 'mine', label: targetName === 'the custom target' ? 'Custom target' : `Only ${targetName}` }]} />
        <Segmented label="Best for" value={o.goal} onChange={(goal) => set({ goal })} options={[{ value: 'stage', label: 'Every stage' }, { value: 'total', label: 'Total damage' }]} />
        <Segmented label="Enemies in range" value={String(o.enemies)} onChange={(n) => set({ enemies: Number(n) })} options={Array.from({ length: MAX_NEARBY + 1 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))} />
        <Segmented label="Item prices" value={free ? 'ignore' : 'count'} onChange={(v) => set({ gold: v === 'ignore' ? null : lastGold.current })} options={[{ value: 'ignore', label: 'Ignore gold' }, { value: 'count', label: 'Count gold' }]} />
        {o.gold !== null && <NumberField label={s.mode === 'mayhem' ? 'Gold to spend' : 'Gold after boots'} icon="gold" value={o.gold} step={1000} digits={0} limits={LIMITS.orderGold} onChange={(gold) => { lastGold.current = Math.round(gold); set({ gold: Math.round(gold) }); }} />}
      </div>
      <p className="note">
        {o.goal === 'stage' ? 'Every stage: being 10% stronger counts the same early and late.' : 'Total damage: adds up raw damage, so the late game weighs more.'}
        {o.enemies > 1 && ` Scored by how fast all ${o.enemies} enemies die, so Hurricane's bolts count.`}
        {' '}{free ? 'Ignoring gold: each item fills one slot and every slot counts the same.' : 'Counting gold: cheaper items arrive sooner and count for longer.'}
        {' '}{o.targets === 'mix' ? `The mix is ${listText(TARGET_PRESETS[s.mode].map((p) => p.label.toLowerCase()))}, weighted equally and gaining health and armor as the game goes on.` : `Any bonus health and armor you set grows through the game and reaches that amount ${free ? 'around the third item' : 'at 11,000 gold'}.`}
      </p>
      <div>
        <p className="note" id="pool-label">Items to consider</p>
        <div className="presets" role="group" aria-labelledby="pool-label">
          {pool.map((id) => {
            const on = active.includes(id);
            return (
              <button key={id} type="button" aria-pressed={on} title={item(id).name} disabled={on && active.length === 1} onClick={() => set({ without: on ? [...o.without, id] : o.without.filter((x) => x !== id) })}>
                <Icon id={id} snap={snap} size={22} />{name(id)}
              </button>
            );
          })}
        </div>
      </div>
      <div className="order-result" aria-live="polite" aria-busy={ready !== key}>
        {!result && <p>Calculating…</p>}
        {result && !best && <p>None of these items can be bought with this much gold.</p>}
        {result && best && spent && (
          <>
            <ol className="order">
              {best.keys.map((id, i) => <li key={id}><Icon id={id} snap={snap} size={44} /><span>{name(id)}{!free && <small>{n0(spent[i])} gold</small>}</span></li>)}
            </ol>
            <p>
              Best of {n0(result.searched)} orders.
              {result.close > 1 && ` ${n0(result.close - 1)} more ${result.close === 2 ? 'is' : 'are'} within 1%, which is too close to call.`}
            </p>
          </>
        )}
      </div>
      {result && best && (
        <>
          <details>
            <summary>The five best orders, and the best for each first item</summary>
            {table('Five best orders', result.top)}
            {table('Best order for each first item', result.byFirst)}
          </details>
          <p className="note">
            Basic attacks only, so life steal, range and augments are worth nothing here. {free ? `Levels rise from ${levelAt(TYPICAL_PRICE)} with one item to ${levelAt(ORDER_SLOTS * TYPICAL_PRICE)} with five.` : 'Each item counts from the moment its full price is saved, and components are worth nothing. Levels rise from 6 at the start to 18 at 16,000 gold.'}
          </p>
        </>
      )}
    </Section>
  );
}

/** Placeholder while the mix is used, so editing the target does not repeat the search. */
const NO_TARGET: Scenario['target'] = { id: CUSTOM, level: 1, bonusHealth: 0, bonusArmor: 0, custom: { health: 1, armor: 0 } };
