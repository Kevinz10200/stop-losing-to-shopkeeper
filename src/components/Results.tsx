import { compare, duel, winners } from '../engine/compare';
import type { Attacker, Outcome, Target } from '../engine/compare';
import type { Purchase } from '../engine/items';
import type { Snapshot } from '../data/schema';
import { SQUISHY_TEAM } from '../scenarios/scenario';
import type { Scenario } from '../scenarios/scenario';
import { resolveTarget } from '../state/resolve';
import { listText, n0, pct, plural, secs, shortName } from './format';
import type { Look } from './format';
import { Icon } from './Icon';
import { LineChart } from './LineChart';
import { Section, Swatch } from './ui';

/** "Lord Dominik's Regards", "Raw attack damage" in the middle of a sentence. */
const inText = (o: { key: string; name: string }) => (o.key === 'raw' ? o.name.toLowerCase() : o.name);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function Verdict({ options, targetName }: { options: Outcome[]; targetName: string }) {
  const usable = options.filter((o) => !o.conflict && o.fight.killed);
  if (usable.length === 0) {
    return (
      <section className="verdict" aria-live="polite">
        <h1>No result</h1>
        <p>{options.every((o) => o.conflict) ? 'None of these options can be bought with the current build. Remove the conflicting item or add another option.' : 'This attacker cannot kill the target. Check attack damage, attack speed and target health.'}</p>
      </section>
    );
  }
  const best = winners(options, 'ttk').map((k) => usable.find((o) => o.key === k)!);
  const lead = best.reduce((x, o) => (o.fight.sustainedDps > x.fight.sustainedDps ? o : x));
  const rest = usable.filter((o) => !best.includes(o)).sort((x, y) => x.fight.timeToKill - y.fight.timeToKill);
  const next = rest[0];
  return (
    <section className="verdict" aria-live="polite">
      <h1>{best.length > 1 ? `${cap(listText(best.map(inText)))} tie against ${targetName}` : `${cap(inText(lead))} kills ${targetName} fastest`}</h1>
      <p>
        {plural(lead.fight.attacks, 'attack')} in {secs(lead.fight.timeToKill)}.
        {best.length > 1 && best.some((o) => duel(lead.fight.sustainedDps, o.fight.sustainedDps, 'dps').winner === 1) && ` The kill takes the same number of attacks, but ${inText(lead)} has the highest sustained DPS at ${n0(lead.fight.sustainedDps)}.`}
        {next && ` ${cap(inText(next))} is next: ${plural(next.fight.attacks, 'attack')} in ${secs(next.fight.timeToKill)}.`}
      </p>
    </section>
  );
}

export function Cards({ baseline, options, snap, look }: { baseline: Outcome; options: Outcome[]; snap: Snapshot; look: Record<string, Look> }) {
  const fastest = winners(options, 'ttk');
  const strongest = winners(options, 'dps');
  const perGold = options.filter((o) => !o.conflict).reduce<Outcome | null>((x, o) => (!x || o.dpsGainPerThousandGold > x.dpsGainPerThousandGold ? o : x), null);
  const usable = options.filter((o) => !o.conflict);
  return (
    <Section id="cards-h" title="Results" intro="Average damage with critical strikes spread evenly. The first attack lands at 0 s.">
      <div className="cards">
        {options.map((o) => (
          <article key={o.key} className={`card${o.conflict ? ' off' : ''}`} style={{ borderTopColor: look[o.key].color }}>
            <header>
              <Icon id={o.key} snap={snap} size={36} />
              <h3>{o.name}<small>{n0(o.cost)} gold{o.topUpAd > 0 && ` + ${o.topUpAd.toFixed(1)} AD`}</small></h3>
            </header>
            {o.conflict ? <p>{o.conflict}.</p> : (
              <>
                <p className="big">{secs(o.fight.timeToKill)}<small>{o.fight.killed ? plural(o.fight.attacks, 'attack') : 'cannot kill'}</small></p>
                <p className="badges">
                  {fastest.includes(o.key) && <span className="badge">★ {fastest.length > 1 ? 'Tied fastest' : 'Fastest'}</span>}
                  {strongest.includes(o.key) && <span className="badge">Highest DPS</span>}
                  {perGold?.key === o.key && options.length > 1 && <span className="badge">Best per gold</span>}
                </p>
                <dl>
                  <div><dt>Sustained DPS</dt><dd>{n0(o.fight.sustainedDps)}<small> (+{n0(o.dpsGain)})</small></dd></div>
                  <div><dt>DPS per 1,000 gold</dt><dd>+{o.dpsGainPerThousandGold.toFixed(1)}</dd></div>
                  <div><dt>First attack</dt><dd>{n0(o.hitAt[0].damage.total)}</dd></div>
                  <div><dt>Armor after penetration</dt><dd>{o.effectiveArmor.toFixed(1)}</dd></div>
                  <div><dt>Damage blocked</dt><dd>{pct(o.damageReduction)}</dd></div>
                  <div><dt>Attack damage</dt><dd>{n0(o.totalAd)}</dd></div>
                  <div><dt>Attacks per second</dt><dd>{o.attackSpeed.toFixed(2)}{o.attackSpeedCapped && ' (cap)'}</dd></div>
                  <div><dt>Critical strikes</dt><dd>{pct(o.critChance)} for {pct(o.critMultiplier)}</dd></div>
                  {o.giantSlayerBonus > 0 && <div><dt>Giant Slayer</dt><dd>+{pct(o.giantSlayerBonus, 1)}</dd></div>}
                  <div><dt>Overkill</dt><dd>{n0(o.fight.overkill)}</dd></div>
                </dl>
              </>
            )}
          </article>
        ))}
      </div>
      <p>
        <strong>Without a purchase:</strong> {baseline.fight.killed ? `${plural(baseline.fight.attacks, 'attack')} in ${secs(baseline.fight.timeToKill)}, ${n0(baseline.fight.sustainedDps)} sustained DPS` : 'the current build cannot kill this target'}. Gains above are measured from here.
      </p>
      <details>
        <summary>Damage of one attack as health falls</summary>
        <div className="scroll">
          <table>
            <thead><tr><th scope="col">Option</th>{baseline.hitAt.map((h) => <th scope="col" key={h.share}>{pct(h.share)} health</th>)}</tr></thead>
            <tbody>
              {[...usable, baseline].map((o) => (
                <tr key={o.key}><th scope="row">{o.name}</th>{o.hitAt.map((h) => <td key={h.share}>{n0(h.damage.total)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <details>
        <summary>What the first attack is made of</summary>
        <div className="scroll">
          <table>
            <thead><tr><th scope="col">Option</th><th scope="col">Attack damage</th><th scope="col">Critical strikes</th><th scope="col">Current-health on-hit</th><th scope="col">Giant Slayer</th><th scope="col">Total</th></tr></thead>
            <tbody>
              {[...usable, baseline].map((o) => {
                const d = o.hitAt[0].damage;
                return <tr key={o.key}><th scope="row">{o.name}</th>{[d.attack, d.crit, d.onHit, d.giantSlayer, d.total].map((v, i) => <td key={i}>{n0(v)}</td>)}</tr>;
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
    return { name: snap.champions.find((c) => c.id === id)!.name, target, options, best: winners(options, 'ttk') };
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
                <th scope="row">{r.name}<small>{n0(r.target.maxHealth)} health, {n0(r.target.armor)} armor</small></th>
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

export function Explain({ attacker, target, targetName, natural, candidates, options, snap, onCounterexample }: { attacker: Attacker; target: Target; targetName: string; natural: number; candidates: Purchase[]; options: Outcome[]; snap: Snapshot; onCounterexample: () => void }) {
  const usable = candidates.filter((c) => options.some((o) => o.key === c.key && !o.conflict && o.fight.killed));
  const pen = options.find((o) => !o.conflict && candidates.some((c) => c.key === o.key && c.stats.armorPen > 0));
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
        Penetration multiplies damage the build already has, so it needs something to multiply. For a level 16 Caitlyn with no items, Blade of the Ruined King kills the same Jinx faster than Lord Dominik’s Regards.
      </p>
      <button type="button" className="fit" onClick={onCounterexample}>Load that matchup</button>
      <p>This tool measures damage only. Life steal, Grievous Wounds, slows and shields can decide a purchase and are not scored.</p>
    </Section>
  );
}
