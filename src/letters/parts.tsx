import { useId } from 'react';
import type { ReactNode } from 'react';
import { listText, looks, n0, secs } from '../components/format';
import { Icon } from '../components/Icon';
import { duel } from '../engine/compare';
import type { Outcome } from '../engine/compare';
import type { Scenario } from '../scenarios/scenario';
import { useLetter } from './context';
import { BOTRK, BUILDS, comparatorLink, fastest, LDR, LEVEL } from './model';

export function Slider({ label, value, shown, min, max, step = 1, onChange }: { label: string; value: number; shown: string; min: number; max: number; step?: number; onChange: (n: number) => void }) {
  const id = useId();
  return (
    <div className="slider">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{shown}</output>
      <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={shown} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

/** An interactive figure in the middle of the text. */
export function Experiment({ title, controls, scenario, children }: { title: string; controls?: ReactNode; scenario?: Scenario; children: ReactNode }) {
  const id = useId();
  return (
    <section className="experiment" aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      {controls && <div className="knobs">{controls}</div>}
      {children}
      {scenario && <p className="open"><a href={comparatorLink(scenario)} target="_blank" rel="noreferrer">Open this fight in the comparator<span className="hidden"> (new tab)</span> ↗</a></p>}
    </section>
  );
}

export function Who({ free }: { free?: boolean }) {
  const { snap, you } = useLetter();
  const name = snap.champions.find((c) => c.id === you.id)!.name;
  const build = BUILDS.find((b) => b.owned.join() === you.owned.join())!.short;
  return <p className="who-line">{name}, level {LEVEL}, owning {build}.{free && ' Attacks only, crits averaged, first attack at 0 s.'}</p>;
}

/** Kill times as bars, quickest first. Shorter is better. */
export function Race({ entries }: { entries: { option: Outcome; label?: string; ids?: string[] }[] }) {
  const { snap } = useLetter();
  const usable = entries.filter((e) => e.option.fight.killed).sort((a, b) => a.option.fight.timeToKill - b.option.fight.timeToKill);
  const look = looks(entries.map((e) => e.option.key));
  const longest = Math.max(...usable.map((e) => e.option.fight.timeToKill), 0.01);
  return (
    <ul className="race">
      {usable.map(({ option: o, label, ids }) => (
        <li key={label ?? o.key}>
          <span className="race-name">{(ids ?? [o.key]).map((id) => <Icon key={id} id={id} snap={snap} size={24} />)}{label ?? o.name}</span>
          <span className="race-track"><i style={{ width: `${(o.fight.timeToKill / longest) * 100}%`, background: ids && ids.length > 1 ? 'var(--muted)' : look[o.key].color }} /></span>
          <span className="race-time"><b>{secs(o.fight.timeToKill)}</b> <small>{n0(o.fight.attacks)} attacks</small></span>
        </li>
      ))}
    </ul>
  );
}

/** What the simulation says, whoever wins. The author does not get to choose this line. */
export function verdict(options: Outcome[], target: string): string {
  const best = fastest(options);
  const name = (k: string) => options.find((o) => o.key === k)!.name;
  if (best.length === 0) return `Nobody kills ${target}.`;
  if (best.length > 1) return `${listText(best.map(name))} tie. Both of us may leave with our dignity.`;
  const rest = options.filter((o) => o.key !== best[0] && o.fight.killed).sort((a, b) => a.fight.timeToKill - b.fight.timeToKill);
  const gap = rest[0] ? duel(options.find((o) => o.key === best[0])!.fight.timeToKill, rest[0].fight.timeToKill, 'ttk').margin : 0;
  const head = `${name(best[0])} kills ${target} first${rest[0] ? `, ${(gap * 100).toFixed(gap < 0.1 ? 1 : 0)}% sooner than ${rest[0].name}` : ''}.`;
  if (best[0] === LDR) return `${head} Please buy the bow.`;
  if (best[0] === BOTRK) return `${head} Well. You appear to have purchased the correct item. This is what we have been asking for.`;
  return `${head} Neither item we were arguing about. Carry on.`;
}

export const Result = ({ children }: { children: ReactNode }) => <p className="result" aria-live="polite">{children}</p>;
