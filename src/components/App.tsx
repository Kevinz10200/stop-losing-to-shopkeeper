import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { loadIndex, loadSnapshot } from '../data/loader';
import { forMode, MODE_NAME, MODES } from '../data/modes';
import type { PatchIndex, Snapshot } from '../data/schema';
import { applyGoldMode, compare } from '../engine/compare';
import { cannotBuy } from '../engine/items';
import { counterexample, CUSTOM, defaultScenario } from '../scenarios/scenario';
import type { Scenario } from '../scenarios/scenario';
import { naturalTarget, resolveAttacker, resolveOption, resolveTarget } from '../state/resolve';
import { decode, encode } from '../state/share';
import { BuildOrder } from './BuildOrder';
import { Disclaimer } from './Disclaimer';
import { looks } from './format';
import { Heatmap } from './Heatmap';
import { Nav, rememberComparator } from './Nav';
import { Cards, Charts, Explain, SquishyTeam, Verdict } from './Results';
import { Setup } from './Setup';
import { Section, Select } from './ui';

interface Loaded {
  index: PatchIndex;
  snap: Snapshot;
  scenario: Scenario;
  warnings: string[];
}

async function open(params: URLSearchParams): Promise<Loaded> {
  const index = await loadIndex();
  const wanted = params.get('p');
  const known = wanted !== null && index.patches.includes(wanted);
  const snap = await loadSnapshot(known ? wanted : index.default);
  const { scenario, warnings } = decode(params, snap);
  if (wanted !== null && !known) warnings.unshift(`This link was made for patch ${wanted.slice(0, 10)}, which is not stored here. Patch ${snap.meta.patch} is used instead, so results can differ.`);
  return { index, snap: forMode(snap, scenario.mode), scenario, warnings };
}

export function App() {
  const [state, setState] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback((params: URLSearchParams) => {
    open(params).then(setState, (e: Error) => setError(e.message));
  }, []);
  useEffect(() => load(new URLSearchParams(window.location.search)), [load]);

  if (error) {
    return (
      <main className="message">
        <h1>The patch data did not load</h1>
        <p>{error}. Reload the page to try again.</p>
      </main>
    );
  }
  if (!state) return <main className="message"><p>Loading patch data…</p></main>;
  return <Tool {...state} setScenario={(scenario) => setState((x) => x && { ...x, scenario })} dismiss={() => setState((x) => x && { ...x, warnings: [] })} load={load} />;
}

interface ToolProps extends Loaded {
  setScenario: (s: Scenario) => void;
  dismiss: () => void;
  load: (p: URLSearchParams) => void;
}

function Tool({ index, snap, scenario: s, warnings, setScenario, dismiss, load }: ToolProps) {
  const update = (change: (s: Scenario) => Scenario) => setScenario(change(s));
  const [copied, setCopied] = useState<'idle' | 'done' | 'manual'>('idle');
  const link = `${window.location.origin}${window.location.pathname}?${encode(s)}`;

  // Keep the address bar shareable, but leave a clean address alone until something changes.
  const first = useRef(s);
  useEffect(() => {
    if (first.current === s && !window.location.search) return;
    const timer = setTimeout(() => {
      window.history.replaceState(null, '', link);
      rememberComparator(new URL(link).search);
    }, 250);
    return () => clearTimeout(timer);
  }, [s, link]);
  useEffect(() => setCopied('idle'), [link]);

  const attacker = useMemo(() => resolveAttacker(s, snap), [s, snap]);
  const target = useMemo(() => resolveTarget(s.target, snap), [s.target, snap]);
  const candidates = useMemo(() => s.candidates.map((k) => resolveOption(k, s, snap)), [s, snap]);
  const { baseline, options } = useMemo(() => compare(attacker, target, candidates, snap.rules, s.goldMode, s.nearby), [attacker, target, candidates, snap, s.goldMode, s.nearby]);
  const mapOptions = useMemo(
    () => applyGoldMode(candidates, attacker.build, s.goldMode, snap.rules).map((x) => x.purchase).filter((p) => !cannotBuy(p, attacker.build, attacker.ranged)),
    [candidates, attacker, s.goldMode, snap],
  );
  const look = useMemo(() => looks(s.candidates), [s.candidates]);
  const natural = naturalTarget(s.target, snap);
  const targetName = s.target.id === CUSTOM ? 'the custom target' : snap.champions.find((c) => c.id === s.target.id)!.name;
  const review = snap.rules.review;
  const example = counterexample(s.patch, s.mode);

  /** Reopens the same setup with one link setting changed. */
  const reopen = (key: 'p' | 'mo', value: string) => {
    const q = encode(s);
    q.set(key, value);
    load(q);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied('done');
    } catch {
      setCopied('manual');
    }
  };

  return (
    <>
      <header className="top">
        <Nav page="comparator" />
        <div className="top-actions">
          <Select label="Mode" value={s.mode} options={MODES.map((m) => ({ value: m, label: MODE_NAME[m] }))} onChange={(m) => reopen('mo', m)} />
          <Select
            label="Patch"
            value={s.patch}
            options={[...index.patches].reverse().map((p) => ({ value: p, label: p }))}
            onChange={(p) => reopen('p', p)}
          />
          <button type="button" onClick={() => setScenario(defaultScenario(s.patch, s.mode))}>Reset</button>
          <button type="button" className="primary" onClick={copy}>{copied === 'done' ? 'Link copied' : 'Copy link'}</button>
        </div>
      </header>
      {copied === 'manual' && (
        <div className="notice">
          <label htmlFor="manual-link">Copying was blocked. Copy this link yourself:</label>
          <input id="manual-link" readOnly value={link} onFocus={(e) => e.target.select()} />
        </div>
      )}
      {warnings.length > 0 && (
        <div className="notice" role="alert">
          <strong>Parts of this link could not be used</strong>
          <ul>{warnings.map((w) => <li key={w}>{w}</li>)}</ul>
          <button type="button" onClick={dismiss}>Dismiss</button>
        </div>
      )}
      {review.status !== 'reviewed' && (
        <div className="notice">Item and champion stats for {s.patch} are loaded, but its combat rules have not been checked yet. {review.notes}</div>
      )}
      <main>
        <Verdict options={options} targetName={targetName} targetId={s.target.id} attackerId={s.attacker.id} candidates={candidates} enemies={s.nearby + 1} snap={snap} />
        <Setup s={s} snap={snap} look={look} update={update} />
        <div className="results">
          <Cards baseline={baseline} options={options} enemies={s.nearby + 1} snap={snap} look={look} />
          <Charts baseline={baseline} options={options} look={look} target={target} />
          <SquishyTeam s={s} snap={snap} attacker={attacker} candidates={candidates} look={look} />
          <Heatmap
            attacker={attacker}
            target={target}
            snap={snap}
            options={mapOptions}
            pair={s.pair}
            metric={s.metric}
            onPair={(pair) => update((x) => ({ ...x, pair }))}
            onMetric={(metric) => update((x) => ({ ...x, metric }))}
            onPick={(health, armor) => update((x) => ({ ...x, target: { ...x.target, bonusHealth: health - natural.health, bonusArmor: armor - natural.armor } }))}
          />
          <Explain attacker={attacker} target={target} targetName={targetName === 'the custom target' ? 'The custom target' : targetName} natural={natural.armor} candidates={candidates} options={options} snap={snap} example={example} onCounterexample={() => { setScenario(example); window.scrollTo({ top: 0 }); }} />
          <BuildOrder s={s} snap={snap} targetName={targetName} onChange={(order) => update((x) => ({ ...x, order }))} />
          <Method snap={snap} />
        </div>
      </main>
      <Disclaimer />
    </>
  );
}

function Method({ snap }: { snap: Snapshot }) {
  const { meta, rules } = snap;
  return (
    <Section id="method-h" title="Data and method">
      <dl className="method">
        <div><dt>From game data</dt><dd>Champion stats, item stats, costs, shop limits, and the values behind Giant Slayer, BotRK, Kraken, Yun Tal, Hurricane, The Collector and Vayne’s W. Patch {meta.patch}, retrieved {meta.retrieved}.</dd></div>
        <div><dt>Checked by hand</dt><dd>Level growth, the {rules.attackSpeedCap} attack speed cap, lethality, and BotRK using health from before the attack lands. {rules.review.date && `Reviewed ${rules.review.date}. `}{rules.review.notes}</dd></div>
        <div><dt>Simplified</dt><dd>Critical strikes are averaged, so time to kill is not the true average over random crits. On-hit and attack damage land together. Attack windup is left out. Charts spread Kraken’s third-attack hit evenly; fights use the real count, starting from zero.</dd></div>
        <div><dt>Assumed</dt><dd>Kraken’s bonus rises in a straight line to 175% as the target’s health reaches zero, and its hit cannot crit. The game files give the numbers but not these two rules. Giant Slayer is taken to raise Vayne’s true damage too, because its text covers all damage. Yun Tal always counts with its full crit, and Flurry starts on the first attack, with its cooldown running from then. Other enemies in range have the target’s health and armor, stay in reach of Hurricane’s bolts, and are killed one at a time. The community wiki says bolts crit and apply on-hit effects but not Vayne’s W; leaving Kraken out is our reading of it.</dd></div>
        <div><dt>Mayhem</dt><dd>Uses its own item values: Kraken keeps its full damage on ranged champions. BotRK has the same numbers as on Summoner’s Rift. Items it does not sell are hidden, and items only sold there are missing. Mayhem’s augments and per-champion damage changes are not included, and target presets are round examples.</dd></div>
        <div><dt>Not simulated</dt><dd>Abilities other than Vayne’s W, champion passives (named under the headline when they add to basic attacks), runes, healing, shields, movement, Mayhem augments, armor reduction such as Black Cleaver, and item passives marked “Stats only”.</dd></div>
      </dl>
      {meta.overrides.length > 0 && <p>Source conflicts: {meta.overrides.join('. ')}.</p>}
      <h3>Sources</h3>
      <ul className="sources">
        {[...meta.sources, ...rules.review.sources].map((x) => <li key={x.url}><a href={x.url} rel="noreferrer" target="_blank">{x.label}</a></li>)}
      </ul>
    </Section>
  );
}
