import { useMemo, useState } from 'react';
import type { CSSProperties, KeyboardEvent } from 'react';
import type { Snapshot } from '../data/schema';
import { breakEven, heatmap } from '../engine/compare';
import type { Attacker, Crossing, HeatCell, Metric, Target } from '../engine/compare';
import type { Purchase } from '../engine/items';
import { LIMITS } from '../state/share';
import { METRICS, axisEnd, n0, pct, secs, shortName } from './format';
import { Combobox } from './Combobox';
import { Icon } from './Icon';
import { StatIcon } from './StatIcon';
import { Section, Segmented } from './ui';

interface Props {
  attacker: Attacker;
  target: Target;
  snap: Snapshot;
  /** Options that can be bought on this build. */
  options: Purchase[];
  pair: [string, string];
  metric: Metric;
  onPair: (p: [string, string]) => void;
  onMetric: (m: Metric) => void;
  onPick: (health: number, armor: number) => void;
}

const span = (lo: number, hi: number, count: number, round: number) =>
  Array.from({ length: count }, (_, i) => Math.round((lo + ((hi - lo) * i) / (count - 1)) / round) * round);
const nearest = (list: number[], v: number) => list.reduce((best, x, i) => (Math.abs(x - v) < Math.abs(list[best] - v) ? i : best), 0);

/** Each point of armor matters less than the last, so the steps widen. A true log scale could not show 0. */
const ARMORS = [2000, 1500, 1000, 800, 600, 400, 300, 200, 150, 100, 60, 30, 0];
const MAX_ARMOR = ARMORS[0];

export function Heatmap(props: Props) {
  const a = props.options.find((o) => o.key === props.pair[0]) ?? props.options[0];
  const b = props.options.find((o) => o.key === props.pair[1] && o.key !== a?.key) ?? props.options.find((o) => o.key !== a?.key);
  if (!a || !b) {
    return <Section id="heat-h" title="Armor and health map"><p>Add a second option that fits the build to see the map.</p></Section>;
  }
  return <Map {...props} a={a} b={b} />;
}

function Map({ attacker, target, snap, options, a, b, metric, onPair, onMetric, onPick }: Props & { a: Purchase; b: Purchase }) {
  const { rules } = snap;
  /** Picking a cell changes the target. Keep the range then, or the grid would rescale under the pointer. */
  const [held, setHeld] = useState<{ health: number; end: number } | null>(null);
  const holds = held !== null && Math.abs(held.health - target.maxHealth) < 0.5;
  const maxHealth = holds ? held.end : axisEnd(target.maxHealth, 5000, LIMITS.health[1]);
  const healths = useMemo(() => span(maxHealth / 5, maxHealth, 9, 50), [maxHealth]);
  const cells = useMemo(() => heatmap(attacker, target, a, b, rules, metric, healths, ARMORS), [attacker, target, a, b, rules, metric, healths]);
  const [byArmor, byHealth] = useMemo(
    () => [breakEven(attacker, target, a, b, rules, 'armor', 0, MAX_ARMOR), breakEven(attacker, target, a, b, rules, 'health', 500, maxHealth)],
    [attacker, target, a, b, rules, maxHealth],
  );
  const [focus, setFocus] = useState<[number, number]>([0, 0]);
  const names = [shortName(a.key, a.name), shortName(b.key, b.name)];
  const here = [nearest(ARMORS, target.armor), nearest(healths, target.maxHealth)];
  const show = (v: number) => (metric === 'ttk' ? secs(v) : n0(v));
  const describe = (c: HeatCell) =>
    `${n0(c.health)} health, ${n0(c.armor)} armor. ${a.name}: ${show(c.a)}. ${b.name}: ${show(c.b)}. ${c.winner === 0 ? 'Tie' : `${names[c.winner === 1 ? 0 : 1]} ahead by ${pct(c.margin, 1)}`}`;
  const move = (e: KeyboardEvent, r: number, col: number) => {
    const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    const row = Math.min(ARMORS.length - 1, Math.max(0, r + d[0]));
    const column = Math.min(healths.length - 1, Math.max(0, col + d[1]));
    document.getElementById(`cell-${row}-${column}`)?.focus();
  };
  /** Choosing the option already on the other side swaps the two. */
  const pick = (first: boolean, key: string) => {
    if (first) onPair([key, key === b.key ? a.key : b.key]);
    else onPair([key === a.key ? b.key : a.key, key]);
  };
  const list = options.map((o) => ({ value: o.key, label: snap.items.find((i) => i.id === o.key)?.name ?? o.name }));
  const icon = (id: string) => <Icon id={id} snap={snap} size={24} />;
  return (
    <Section id="heat-h" title="Armor and health map" intro="Every cell is a full fight at that armor and maximum health. Armor steps widen toward the top, where each point matters less. Select a cell to make it the target.">
      <div className="controls">
        <Combobox label="First option" icon={icon} value={a.key} options={list} onChange={(k) => pick(true, k)} />
        <Combobox label="Second option" icon={icon} value={b.key} options={list} onChange={(k) => pick(false, k)} />
        <Segmented label="Measure" value={metric} options={[...METRICS]} onChange={onMetric} />
      </div>
      <div className="heat-key">
        <span><i className="cell-a" />{a.name} ahead</span>
        <span><i className="cell-tie" />Tie</span>
        <span><i className="cell-b" />{b.name} ahead</span>
        <span><i className="cell-here" />Closest to the target</span>
      </div>
      <div className="scroll" tabIndex={-1}>
        <table className="heat">
          <caption className="hidden">Who is ahead and by how much, by total armor and maximum health</caption>
          <thead>
            <tr>
              <td colSpan={2} rowSpan={2} className="corner" />
              <th scope="colgroup" colSpan={healths.length} className="axis-x"><span><StatIcon kind="health" /> Max health</span></th>
            </tr>
            <tr>
              {healths.map((h) => <th scope="col" key={h}>{n0(h)}</th>)}
            </tr>
          </thead>
          <tbody>
            {cells.map((row, r) => (
              <tr key={ARMORS[r]}>
                {r === 0 && <th scope="rowgroup" rowSpan={ARMORS.length} className="axis-y"><span><StatIcon kind="armor" /> Total armor</span></th>}
                <th scope="row">{n0(ARMORS[r])}</th>
                {row.map((c, i) => (
                  <td key={c.health}>
                    <button
                      type="button"
                      id={`cell-${r}-${i}`}
                      tabIndex={focus[0] === r && focus[1] === i ? 0 : -1}
                      className={`${c.winner === 1 ? 'a' : c.winner === -1 ? 'b' : 'tie'}${here[0] === r && here[1] === i ? ' here' : ''}`}
                      style={{ '--strength': `${c.winner === 0 ? 0 : 14 + 46 * Math.min(1, c.margin / 0.3)}%` } as CSSProperties}
                      title={describe(c)}
                      aria-label={describe(c)}
                      onFocus={() => setFocus([r, i])}
                      onKeyDown={(e) => move(e, r, i)}
                      onClick={() => {
                        setHeld({ health: c.health, end: maxHealth });
                        onPick(c.health, c.armor);
                      }}
                    >
                      {c.winner === 0 ? 'Tie' : <>{names[c.winner === 1 ? 0 : 1]}<b>{pct(c.margin, c.margin < 0.0995 ? 1 : 0)}</b></>}
                    </button>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {target.armor > MAX_ARMOR && <p className="note">The target has {n0(target.armor)} armor, more than this map shows. The outline marks the closest row.</p>}
      <h3>Where the lead changes</h3>
      <p>{crossingText(byArmor, names, 'armor', `At ${n0(target.maxHealth)} health, from 0 to ${n0(MAX_ARMOR)} armor`)}</p>
      <p>{crossingText(byHealth, names, 'health', `At ${n0(target.armor)} armor, from 500 to ${n0(maxHealth)} health`)}</p>
      <p className="note">These points use sustained DPS, which changes smoothly. Time to kill moves in whole attacks, so it can tie or flip back and forth around them.</p>
    </Section>
  );
}

function crossingText(list: Crossing[], names: string[], unit: string, where: string): string {
  if (list.length === 0) return `${where}, the lead never changes.`;
  return `${where}: ${list.map((c) => `${names[c.above === 1 ? 0 : 1]} takes the lead above ${n0(c.at)} ${unit}`).join(', then ')}.`;
}
