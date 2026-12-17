import { compare, duel, winners } from '../engine/compare';
import type { Attacker, Outcome, Target } from '../engine/compare';
import type { Purchase } from '../engine/items';
import type { Snapshot } from '../data/schema';
import { PARTLY_SIMULATED } from '../data/support';
import { SQUISHY_TEAM } from '../scenarios/scenario';
import type { Scenario } from '../scenarios/scenario';
import { resolveTarget } from '../state/resolve';
import { listText, n0, pct, plural, secs, shortName } from './format';
import type { Look } from './format';
import { ChampionIcon, Icon } from './Icon';
import { LineChart } from './LineChart';
import { Stat, StatIcon } from './StatIcon';
import type { StatKind } from './StatIcon';
import { Section, Swatch } from './ui';

/** "LDR" stays as it is; "Raw attack damage" loses its capital in the middle of a sentence. */
const inText = (o: { key: string; name: string }) => (o.key === 'raw' ? o.name.toLowerCase() : o.name);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Says what the attacker's own kit would add, and which options that makes look too strong. */
function MissingKit({ attackerId, options, candidates, snap }: { attackerId: string; options: Outcome[]; candidates: Purchase[]; snap: Snapshot }) {
  const kit = PARTLY_SIMULATED[attackerId];
  if (!kit) return null;
  const pen = candidates.filter((c) => c.stats.armorPen > 0 && options.some((o) => o.key === c.key && !o.conflict)).map((c) => c.name);
  return (
    <p className="missing">
      <strong>Not counted for {snap.champions.find((c) => c.id === attackerId)?.name}:</strong> {kit.missing}.
      {kit.ignoresArmor && pen.length > 0 && ` Armor penetration does not raise that damage, so ${listText(pen)} ${pen.length > 1 ? 'look' : 'looks'} better here than in a real fight.`}
    </p>
  );
}

/** Options that kill everyone in range first. Empty when the target stands alone. */
const groupWinners = (options: Outcome[]) => {
  const usable = options.filter((o) => !o.conflict && o.group?.killed);
  const first = Math.min(...usable.map((o) => o.group!.timeToKill));
  return usable.filter((o) => duel(o.group!.timeToKill, first, 'ttk').winner === 0).map((o) => o.key);
};

export function Verdict({ options, targetName, targetId, attackerId, candidates, enemies, snap }: { options: Outcome[]; targetName: string; targetId: string; attackerId: string; candidates: Purchase[]; enemies: number; snap: Snapshot }) {
  const usable = options.filter((o) => !o.conflict && o.fight.killed);
  if (usable.length === 0) {
    return (
      <section className="verdict" aria-live="polite">
        <ChampionIcon id={targetId} snap={snap} size={64} />
        <h1>No result</h1>
        <p>{options.every((o) => o.conflict) ? 'None of these options can be bought with the current build. Remove the conflicting item or add another option.' : 'This attacker cannot kill the target. Check attack damage, attack speed and target health.'}</p>
      </section>
    );
  }
  const best = winners(options, 'ttk').map((k) => usable.find((o) => o.key === k)!);
  const lead = best.reduce((x, o) => (o.fight.sustainedDps > x.fight.sustainedDps ? o : x));
  const rest = usable.filter((o) => !best.includes(o)).sort((x, y) => x.fight.timeToKill - y.fight.timeToKill);
  const next = rest[0];
  const all = groupWinners(options).map((k) => usable.find((o) => o.key === k)).filter((o) => o !== undefined);
  return (
    <section className="verdict" aria-live="polite">
      <ChampionIcon id={targetId} snap={snap} size={64} />
      <h1>{best.length > 1 ? `${cap(listText(best.map(inText)))} tie against ${targetName}` : `${cap(inText(lead))} kills ${targetName} fastest`}</h1>
      <p>
        {plural(lead.fight.attacks, 'attack')} in {secs(lead.fight.timeToKill)}.
        {best.length > 1 && best.some((o) => duel(lead.fight.sustainedDps, o.fight.sustainedDps, 'dps').winner === 1) && ` The kill takes the same number of attacks, but ${inText(lead)} has the highest sustained DPS at ${n0(lead.fight.sustainedDps)}.`}
        {next && ` ${cap(inText(next))} is next: ${plural(next.fight.attacks, 'attack')} in ${secs(next.fight.timeToKill)}.`}
        {all.length > 0 && ` To kill all ${enemies} enemies in range, ${listText(all.map(inText))} ${all.length > 1 ? 'are' : 'is'} fastest at ${secs(all[0].group!.timeToKill)}.`}
      </p>
      <MissingKit attackerId={attackerId} options={options} candidates={candidates} snap={snap} />
    </section>
  );
}

const ICON_KEY: [StatKind, string][] = [
  ['health', 'Health'],
  ['armor', 'Armor'],
  ['pen', 'Target armor after penetration'],
  ['ad', 'Attack damage'],
  ['speed', 'Attacks per second. A range means without and with Yun Tal’s Flurry'],
  ['crit', 'Crit chance × crit damage'],
  ['onHit', 'Item on-hit damage: BotRK on the first attack, Kraken on every third'],
  ['giantSlayer', 'Giant Slayer bonus damage'],
  ['gold', 'Gold cost'],
];

export function Cards({ baseline, options, enemies, snap, look }: { baseline: Outcome; enemies: number; options: Outcome[]; snap: Snapshot; look: Record<string, Look> }) {
  const fastest = winners(options, 'ttk');
  const strongest = winners(options, 'dps');
  const cleaners = groupWinners(options);
  const perGold = options.filter((o) => !o.conflict).reduce<Outcome | null>((x, o) => (!x || o.dpsGainPerThousandGold > x.dpsGainPerThousandGold ? o : x), null);
  const usable = options.filter((o) => !o.conflict);
  const attackerHit = baseline.input.trueHit;
  return (
    <Section id="cards-h" title="Results" intro="Average damage with critical strikes spread evenly. The first attack lands at 0 s.">
      <div className="cards">
        {options.map((o) => (
          <article key={o.key} className={`card${o.conflict ? ' off' : ''}`} style={{ borderTopColor: look[o.key].color }}>
            <header>
              <Icon id={o.key} snap={snap} size={36} />
              <h3>{o.name}<small className="stats"><Stat kind="gold" name="Cost in gold">{n0(o.cost)}</Stat>{o.topUpAd > 0 && <Stat kind="ad" name="Attack damage for the gold saved">+{o.topUpAd.toFixed(1)}</Stat>}</small></h3>
            </header>
            {o.conflict ? <p>{o.conflict}.</p> : (
              <>
                <p className="big">{secs(o.fight.timeToKill)}<small>{o.fight.killed ? plural(o.fight.attacks, 'attack') : 'cannot kill'}</small></p>
                <p className="badges">
                  {fastest.includes(o.key) && <span className="badge">★ {fastest.length > 1 ? 'Tied fastest' : 'Fastest'}</span>}
                  {cleaners.includes(o.key) && <span className="badge">{cleaners.length > 1 ? 'Tied fastest' : 'Fastest'} on all {enemies}</span>}
                  {strongest.includes(o.key) && <span className="badge">Highest DPS</span>}
                  {perGold?.key === o.key && options.length > 1 && <span className="badge">Best per gold</span>}
                </p>
                <dl>
                  <div><dt>Sustained DPS</dt><dd>{n0(o.fight.sustainedDps)}<small> (+{n0(o.dpsGain)})</small></dd></div>
                  <div><dt>Per 1,000 gold</dt><dd>+{o.dpsGainPerThousandGold.toFixed(1)}</dd></div>
                  <div><dt>First attack</dt><dd>{n0(o.firstHit.total)}</dd></div>
                  {o.group && <div><dt>Kill all {enemies}</dt><dd>{secs(o.group.timeToKill)}</dd></div>}
                </dl>
                <div className="stat-grid">
                  <Stat kind="ad" name="Attack damage">{n0(o.totalAd)}</Stat>
                  <Stat kind="speed" name={o.input.flurry ? 'Attacks per second, without and with Flurry' : 'Attacks per second'}>{o.attackSpeed.toFixed(2)}{o.input.flurry && !o.attackSpeedCapped && `–${o.input.flurry.attacksPerSecond.toFixed(2)}`}{o.attackSpeedCapped && ' (cap)'}</Stat>
                  <Stat kind="crit" name="Critical strike chance and damage">{pct(o.critChance)} ×{o.critMultiplier.toFixed(1)}</Stat>
                  <Stat kind="pen" name="Target armor after penetration">{o.effectiveArmor.toFixed(1)}</Stat>
                  {o.hitAt[0].damage.onHit > 0 && <Stat kind="onHit" name="Current-health damage on the first attack">{n0(o.hitAt[0].damage.onHit)}</Stat>}
                  {o.nthHit && <Stat kind="onHit" name={`Damage every ${o.nthHit.every} attacks at full health, more as health falls`}>{n0(o.nthHit.damage)} per {o.nthHit.every}</Stat>}
                  {o.giantSlayerBonus > 0 && <Stat kind="giantSlayer" name="Bonus damage from Giant Slayer">+{pct(o.giantSlayerBonus, 1)}</Stat>}
                </div>
              </>
            )}
          </article>
        ))}
      </div>
      <p>
        <strong>Without a purchase:</strong> {baseline.fight.killed ? `${plural(baseline.fight.attacks, 'attack')} in ${secs(baseline.fight.timeToKill)}, ${n0(baseline.fight.sustainedDps)} sustained DPS` : 'the current build cannot kill this target'}. Gains above are measured from here.
      </p>
      <details>
        <summary>What the icons mean</summary>
        <ul className="icon-key">
          {ICON_KEY.map(([kind, text]) => <li key={kind}><StatIcon kind={kind} /> {text}</li>)}
        </ul>
      </details>
      <details>
        <summary>Damage as health falls, armor and overkill</summary>
        <div className="scroll">
          <table>
            <thead><tr><th scope="col">Option</th>{baseline.hitAt.map((h) => <th scope="col" key={h.share}>{pct(h.share)} health</th>)}<th scope="col">Blocked by armor</th><th scope="col">Overkill</th></tr></thead>
            <tbody>
              {[...usable, baseline].map((o) => (
                <tr key={o.key}><th scope="row">{o.name}</th>{o.hitAt.map((h) => <td key={h.share}>{n0(h.damage.total)}</td>)}<td>{pct(o.damageReduction)}</td><td>{n0(o.fight.overkill)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <details>
        <summary>What an average attack at full health is made of</summary>
        <div className="scroll">
          <table>
            <thead><tr><th scope="col">Option</th><th scope="col">Attack damage</th><th scope="col">Critical strikes</th><th scope="col">Current-health on-hit</th><th scope="col">Third-attack hit, averaged</th>{attackerHit && <th scope="col">True damage from W, averaged</th>}<th scope="col">Giant Slayer</th><th scope="col">Total</th></tr></thead>
            <tbody>
              {[...usable, baseline].map((o) => {
                const d = o.hitAt[0].damage;
                return <tr key={o.key}><th scope="row">{o.name}</th>{[d.attack, d.crit, d.onHit, d.nthAttack, ...(attackerHit ? [d.trueDamage] : []), d.giantSlayer, d.total].map((v, i) => <td key={i}>{n0(v)}</td>)}</tr>;
              })}
            </tbody>
          </table>
        </div>
      </details>
    </Section>
  );
}

export function Charts({ baseline, options, look, target }: { baseline: Outcome; options: Outcome[]; look: Record<string, Look>; target: Target }) {
  const shown = [...options.filter((o) => !o.conflict), baseline];
  const killers = shown.filter((o) => o.fight.killed);
  const longest = Math.max(0.1, ...killers.filter((o) => o.key !== 'none' || killers.length === 1).map((o) => o.fight.timeToKill)) * 1.05;
  return (
    <Section id="charts-h" title="Over the fight">
      <div className="charts">
        <LineChart
          title="Damage of each attack as the target loses health"
          reverse
          xMax={100}
          xLabel="Health remaining"
          yLabel="Damage"
          formatX={(x) => `${Math.round(x)}%`}
          formatY={n0}
          series={shown.map((o) => ({ key: o.key, name: o.name, look: look[o.key], points: o.hitAt.map((h) => [h.share * 100, h.damage.total] as [number, number]).concat([[0, o.hitAt[0].damage.total - (o.hitAt[0].damage.total - o.hitAt[2].damage.total) * 2]]) }))}
        />
        {killers.length > 0 && (
          <LineChart
            title="Target health over time"
            step
            xMax={longest}
            xLabel="Seconds"
            yLabel="Health"
            formatX={(x) => x.toFixed(longest < 5 ? 1 : 0)}
            formatY={n0}
            series={killers.map((o) => ({
              key: o.key,
              name: o.name,
              look: look[o.key],
              points: [[0, target.maxHealth] as [number, number], ...o.fight.hits.filter((h) => h.time <= longest).map((h) => [h.time, h.healthAfter] as [number, number]), [Math.min(longest, o.fight.timeToKill), o.fight.timeToKill <= longest ? 0 : (o.fight.hits.filter((h) => h.time <= longest).at(-1)?.healthAfter ?? 0)]],
            }))}
          />
        )}
      </div>
    </Section>
  );
}

export function SquishyTeam({ s, snap, attacker, candidates, look }: { s: Scenario; snap: Snapshot; attacker: Attacker; candidates: Purchase[]; look: Record<string, Look> }) {
  const rows = SQUISHY_TEAM.filter((id) => snap.champions.some((c) => c.id === id)).map((id) => {
    const target = resolveTarget({ ...s.target, id, bonusHealth: 0, bonusArmor: 0 }, snap);
    const options = compare(attacker, target, candidates, snap.rules, s.goldMode).options.filter((o) => !o.conflict);
    return { id, name: snap.champions.find((c) => c.id === id)!.name, target, options, best: winners(options, 'ttk') };
  });
  const columns = rows[0]?.options ?? [];
  const level = s.target.id === 'custom' ? 16 : s.target.level;
  if (columns.length === 0) return null;
  const mean = (f: (o: Outcome) => number, i: number) => rows.reduce((sum, r) => sum + f(r.options[i]), 0) / rows.length;
  const meanTtk = columns.map((_, i) => mean((o) => o.fight.timeToKill, i));
  const meanDps = columns.map((_, i) => mean((o) => o.fight.sustainedDps, i));
  const wins = columns.map((c) => rows.filter((r) => r.best.includes(c.key)).length);
  return (
    <Section id="team-h" title="Five squishy targets, no defensive items" intro={`Level ${level}, each fought alone with the same build. The averages count every target equally; this is not a teamfight.`}>
      <div className="scroll">
        <table className="team">
          <thead>
            <tr><th scope="col">Target</th>{columns.map((c) => <th scope="col" key={c.key}><Swatch look={look[c.key]} />{shortName(c.key, c.name)}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name}>
                <th scope="row">
                  <div className="who"><ChampionIcon id={r.id} snap={snap} size={32} /><span>{r.name}<small className="stats"><Stat kind="health" name="Max health">{n0(r.target.maxHealth)}</Stat><Stat kind="armor" name="Total armor">{n0(r.target.armor)}</Stat></small></span></div>
                </th>
                {r.options.map((o) => (
                  <td key={o.key} className={r.best.includes(o.key) ? 'best' : undefined}>
                    {r.best.includes(o.key) && <span aria-label="Fastest">★ </span>}{secs(o.fight.timeToKill)}
                    <small>{plural(o.fight.attacks, 'attack')}, {n0(o.fight.sustainedDps)} DPS</small>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><th scope="row">Average time to kill</th>{meanTtk.map((v, i) => <td key={i}>{secs(v)}</td>)}</tr>
            <tr><th scope="row">Average DPS</th>{meanDps.map((v, i) => <td key={i}>{n0(v)}</td>)}</tr>
            <tr><th scope="row">Fastest or tied</th>{wins.map((v, i) => <td key={i}>{v} of {rows.length}</td>)}</tr>
          </tfoot>
        </table>
      </div>
    </Section>
  );
}

/** Splits one option's DPS gain by adding its parts one at a time. */
function parts(p: Purchase, attacker: Attacker, target: Target, rules: Snapshot['rules']) {
  const dps = (x: Purchase) => compare(attacker, target, [x], rules).options[0].fight.sustainedDps;
  const flat: Purchase = { ...p, stats: { ...p.stats, armorPen: 0, lethality: 0 }, passives: {} };
  const pen: Purchase = { ...p, passives: {} };
  const base = compare(attacker, target, [], rules).baseline.fight.sustainedDps;
  return { stats: dps(flat) - base, penetration: dps(pen) - dps(flat), passive: dps(p) - dps(pen) };
}

export function Explain({ attacker, target, targetName, natural, candidates, options, snap, example, onCounterexample }: { attacker: Attacker; target: Target; targetName: string; natural: number; candidates: Purchase[]; options: Outcome[]; snap: Snapshot; example: Scenario; onCounterexample: () => void }) {
  const usable = candidates.filter((c) => options.some((o) => o.key === c.key && !o.conflict && o.fight.killed));
  const pen = options.find((o) => !o.conflict && candidates.some((c) => c.key === o.key && c.stats.armorPen > 0));
  const kraken = options.find((o) => !o.conflict && o.nthHit);
  const bork = options.find((o) => !o.conflict && o.hitAt[0].damage.onHit > 0);
  return (
    <Section id="why-h" title="Why the numbers come out this way">
      <p>
        {targetName} has {n0(natural)} armor before buying anything, because armor grows with level. That alone blocks {pct(natural / (100 + natural))} of physical damage, so there is something to penetrate even on a target with no armor items.
        {pen && ` Here ${pen.name} lowers total armor from ${n0(target.armor)} to ${n0(pen.effectiveArmor)}, and that applies to the attack damage and critical strikes from the rest of the build too.`}
      </p>
      {bork && (
        <p>
          {bork.name} adds {n0(bork.hitAt[0].damage.onHit)} damage to the first attack but {n0(bork.hitAt[4].damage.onHit)} at 10% health, since it scales with current health. It cannot crit, and ranged attackers get a smaller share than melee. It gains on large health pools and on builds with little damage of their own.
        </p>
      )}
      {kraken?.nthHit && (
        <p>
          {kraken.name} hits for {n0(kraken.nthHit.damage)} extra on every third attack at full health, and more as the target drops. That is the reverse of BotRK, which fades. The bonus is a fixed amount by level, so it counts for less as the target’s health grows.
        </p>
      )}
      {usable.length > 0 && (
        <>
          <h3>Where each option’s DPS gain comes from</h3>
          <div className="scroll">
            <table>
              <thead><tr><th scope="col">Option</th><th scope="col">AD, speed and crit</th><th scope="col">Penetration</th><th scope="col">Passive</th></tr></thead>
              <tbody>
                {usable.map((c) => {
                  const g = parts(c, attacker, target, snap.rules);
                  return <tr key={c.key}><th scope="row">{c.name}</th><td>+{n0(g.stats)}</td><td>+{n0(g.penetration)}</td><td>+{n0(g.passive)}</td></tr>;
                })}
              </tbody>
            </table>
          </div>
          <p className="note">Parts are added left to right, so each one includes its effect on those before it. Equal-gold top-ups are left out.</p>
        </>
      )}
      <h3>When penetration loses</h3>
      <p>
        Penetration multiplies damage the build already has, so it needs something to multiply. For a level {example.attacker.level} Tristana with no items, BotRK kills {snap.champions.find((c) => c.id === example.target.id)!.name}{example.target.bonusHealth > 0 && ` (+${n0(example.target.bonusHealth)} health, +${n0(example.target.bonusArmor)} armor)`} faster than LDR.
      </p>
      <button type="button" className="fit" onClick={onCounterexample}>Load that matchup</button>
      <p>This tool measures damage only. Life steal, Grievous Wounds, slows and shields can decide a purchase and are not scored.</p>
    </Section>
  );
}
