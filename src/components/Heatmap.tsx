import { useMemo, useState } from 'react';
import type { CSSProperties, KeyboardEvent } from 'react';
import type { Rules } from '../data/schema';
import { breakEven, heatmap } from '../engine/compare';
import type { Attacker, Crossing, HeatCell, Metric, Target } from '../engine/compare';
import type { Purchase } from '../engine/items';
import { METRICS, n0, pct, secs, shortName } from './format';
import { Section, Segmented, Select } from './ui';

interface Props {
  attacker: Attacker;
  target: Target;
  rules: Rules;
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

export function Heatmap(props: Props) {
  const a = props.options.find((o) => o.key === props.pair[0]) ?? props.options[0];
  const b = props.options.find((o) => o.key === props.pair[1] && o.key !== a?.key) ?? props.options.find((o) => o.key !== a?.key);
  if (!a || !b) {
    return <Section id="heat-h" title="Armor and health map"><p>Add a second option that fits the build to see the map.</p></Section>;
  }
  return <Map {...props} a={a} b={b} />;
}

function Map({ attacker, target, rules, options, a, b, metric, onPair, onMetric, onPick }: Props & { a: Purchase; b: Purchase }) {
  const maxHealth = Math.max(5000, Math.ceil((target.maxHealth * 1.3) / 1000) * 1000);
  const maxArmor = Math.max(300, Math.ceil((target.armor * 1.3) / 50) * 50);
  const healths = useMemo(() => span(maxHealth / 5, maxHealth, 9, 50), [maxHealth]);
  const armors = useMemo(() => span(0, maxArmor, 11, 5).reverse(), [maxArmor]);
  const cells = useMemo(() => heatmap(attacker, target, a, b, rules, metric, healths, armors), [attacker, target, a, b, rules, metric, healths, armors]);
  const [byArmor, byHealth] = useMemo(
    () => [breakEven(attacker, target, a, b, rules, 'armor', 0, maxArmor), breakEven(attacker, target, a, b, rules, 'health', 500, maxHealth)],
    [attacker, target, a, b, rules, maxArmor, maxHealth],
  );
  const [focus, setFocus] = useState<[number, number]>([0, 0]);
  const names = [shortName(a.key, a.name), shortName(b.key, b.name)];
  const here = [nearest(armors, target.armor), nearest(healths, target.maxHealth)];
  const show = (v: number) => (metric === 'ttk' ? secs(v) : n0(v));
  const describe = (c: HeatCell) =>
    `${n0(c.health)} health, ${c.armor} armor. ${a.name}: ${show(c.a)}. ${b.name}: ${show(c.b)}. ${c.winner === 0 ? 'Tie' : `${names[c.winner === 1 ? 0 : 1]} ahead by ${pct(c.margin, 1)}`}`;
  const move = (e: KeyboardEvent, r: number, col: number) => {
    const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    const row = Math.min(armors.length - 1, Math.max(0, r + d[0]));
    const column = Math.min(healths.length - 1, Math.max(0, col + d[1]));
    document.getElementById(`cell-${row}-${column}`)?.focus();
  };
  /** Choosing the option already on the other side swaps the two. */
  const pick = (first: boolean, key: string) => {
    if (first) onPair([key, key === b.key ? a.key : b.key]);
    else onPair([key === a.key ? b.key : a.key, key]);
  };
  const list = options.map((o) => ({ value: o.key, label: o.name }));
  return (
    <Section id="heat-h" title="Armor and health map" intro="Every cell is a full fight at that armor and maximum health. Rows are total armor, columns are maximum health. Select a cell to make it the target.">
      <div className="controls">
        <Select label="First option" value={a.key} options={list} onChange={(k) => pick(true, k)} />
        <Select label="Second option" value={b.key} options={list} onChange={(k) => pick(false, k)} />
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
              <th scope="col">Armor</th>
              {healths.map((h) => <th scope="col" key={h}>{n0(h)}</th>)}
            </tr>
          </thead>
          <tbody>
            {cells.map((row, r) => (
              <tr key={armors[r]}>
                <th scope="row">{armors[r]}</th>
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
                      onClick={() => onPick(c.health, c.armor)}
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
      <h3>Where the lead changes</h3>
      <p>{crossingText(byArmor, names, 'armor', `At ${n0(target.maxHealth)} health, from 0 to ${maxArmor} armor`)}</p>
      <p>{crossingText(byHealth, names, 'health', `At ${target.armor.toFixed(0)} armor, from 500 to ${n0(maxHealth)} health`)}</p>
      <p className="note">These points use sustained DPS, which changes smoothly. Time to kill moves in whole attacks, so it can tie or flip back and forth around them.</p>
    </Section>
  );
}

function crossingText(list: Crossing[], names: string[], unit: string, where: string): string {
  if (list.length === 0) return `${where}, the lead never changes.`;
  return `${where}: ${list.map((c) => `${names[c.above === 1 ? 0 : 1]} takes the lead above ${n0(c.at)} ${unit}`).join(', then ')}.`;
}
