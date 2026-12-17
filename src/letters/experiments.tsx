import { useMemo, useState } from 'react';
import { Combobox } from '../components/Combobox';
import { listText, n0, pct, secs } from '../components/format';
import { ChampionIcon, Icon } from '../components/Icon';
import { LineChart } from '../components/LineChart';
import { Segmented, Select } from '../components/ui';
import { PARTLY_SIMULATED } from '../data/support';
import { SQUISHY_TEAM, TARGET_PRESETS } from '../scenarios/scenario';
import { naturalTarget, resolveTarget } from '../state/resolve';
import { useLetter } from './context';
import { BOTRK, BUILDS, comparatorLink, hitAt, KRAKEN, LDR, LEVEL, naturalArmor, ownAttack, passiveDamage, passiveShare, penetrate, penetration, players, run, scene, scoreboard } from './model';
import { Experiment, Race, Result, Slider, verdict, Who } from './parts';

const percent = (x: number) => `${Math.round(x * 100)}%`;

/** Sets who the reader plays in every experiment of the letter. */
export function YouAre() {
  const { snap, you, setYou } = useLetter();
  const kit = PARTLY_SIMULATED[you.id];
  return (
    <Experiment
      title="Who are you?"
      controls={
        <>
          <Combobox label="You play" value={you.id} options={players(snap).map((c) => ({ value: c.id, label: c.name, note: c.id in PARTLY_SIMULATED ? 'Partly simulated' : undefined }))} icon={(id) => <ChampionIcon id={id} snap={snap} size={24} />} onChange={(id) => setYou({ ...you, id })} />
          <Segmented label="You already own" value={you.owned.join()} options={BUILDS.map((b) => ({ value: b.owned.join(), label: b.label }))} onChange={(v) => setYou({ ...you, owned: BUILDS.find((b) => b.owned.join() === v)!.owned })} />
        </>
      }
    >
      <Result>Level {LEVEL}. One item slot open. Every experiment below now uses this.</Result>
      {kit && <p className="caveat">Not counted for this champion: {kit.missing}.{kit.ignoresArmor && ' Penetration does not raise that damage, so it will look a little better below than it is.'}</p>}
    </Experiment>
  );
}

export function NaturalArmor() {
  const { snap } = useLetter();
  const [id, setId] = useState('Lux');
  const [level, setLevel] = useState(LEVEL);
  const pen = penetration(snap);
  const p = penetrate(naturalArmor(snap, id, level), pen);
  const name = (x: string) => snap.champions.find((c) => c.id === x)!.name;
  return (
    <Experiment
      title="Armor nobody paid for"
      controls={
        <>
          <Combobox label="Enemy" value={id} options={snap.champions.map((c) => ({ value: c.id, label: c.name }))} icon={(x) => <ChampionIcon id={x} snap={snap} size={24} />} onChange={setId} />
          <Slider label="Their level" value={level} shown={String(level)} min={1} max={LEVEL} onChange={setLevel} />
        </>
      }
    >
      <div className="armor-bar" role="img" aria-label={`${p.armor.toFixed(0)} armor, of which ${p.ignored.toFixed(0)} is ignored and ${p.left.toFixed(0)} still counts`}>
        <span className="counts" style={{ flexGrow: 1 - pen }}><b>{p.left.toFixed(0)}</b> still counts</span>
        <span className="ignored" style={{ flexGrow: pen }}><b>{p.ignored.toFixed(0)}</b> ignored</span>
      </div>
      <Result>{name(id)} has {p.armor.toFixed(0)} armor without buying any. Ignoring {pct(pen)} of it makes every physical hit <strong>{pct(p.gain, 1)} stronger</strong>.</Result>
      <table>
        <caption>Five people who bought no armor, at level {level}</caption>
        <thead><tr><th scope="col">Enemy</th><th scope="col">Armor</th><th scope="col">From penetration alone</th></tr></thead>
        <tbody>
          {SQUISHY_TEAM.map((x) => {
            const q = penetrate(naturalArmor(snap, x, level), pen);
            return <tr key={x}><th scope="row"><ChampionIcon id={x} snap={snap} size={24} />{name(x)}</th><td>{q.armor.toFixed(0)}</td><td>+{pct(q.gain, 1)}</td></tr>;
          })}
        </tbody>
      </table>
    </Experiment>
  );
}

/** Full items against someone with health items and no armor. */
export function SquishyFight() {
  const { meta, snap, you } = useLetter();
  const mage = TARGET_PRESETS[meta.mode][1].target;
  const [health, setHealth] = useState(mage.bonusHealth);
  const s = scene(meta.patch, meta.mode, you, { ...mage, id: 'Lux', bonusHealth: health, bonusArmor: 0 }, [LDR, BOTRK, KRAKEN, 'raw']);
  const options = run(s, snap);
  return (
    <Experiment title="The whole item against Lux" scenario={s} controls={<Slider label="Health she bought" value={health} shown={n0(health)} min={0} max={3000} step={100} onChange={setHealth} />}>
      <Who free />
      <Race entries={options.map((option) => ({ option, label: option.key === 'raw' ? `+${s.raw.ad} attack damage` : undefined }))} />
      <Result>{verdict(options, 'Lux')}</Result>
    </Experiment>
  );
}

export function CurrentHealth() {
  const { meta, snap, you } = useLetter();
  const [share, setShare] = useState(1);
  const [health, setHealth] = useState(4000);
  const [armor, setArmor] = useState(100);
  const ratio = passiveShare(snap).ranged;
  const now = passiveDamage(ratio, health * share, armor);
  const pen = penetrate(armor, penetration(snap));
  const attack = ownAttack(scene(meta.patch, meta.mode, you, TARGET_PRESETS[meta.mode][3].target, []), snap);
  const added = attack * (pen.after - pen.before);
  const blade = { color: 'var(--s3)', dash: '8 4' };
  const bow = { color: 'var(--s1)', dash: 'none' };
  return (
    <Experiment
      title="Watch it run out"
      controls={
        <>
          <Slider label="Health they have left" value={share * 100} shown={percent(share)} min={1} max={100} onChange={(x) => setShare(x / 100)} />
          <Slider label="Their maximum health" value={health} shown={n0(health)} min={1000} max={10000} step={100} onChange={setHealth} />
          <Slider label="Their armor" value={armor} shown={n0(armor)} min={0} max={400} step={5} onChange={setArmor} />
        </>
      }
    >
      <dl className="pairs">
        <div><dt>BotRK’s passive, as advertised</dt><dd>{n0(now.raw)}</dd></div>
        <div><dt>After armor</dt><dd>{n0(now.dealt)}</dd></div>
        <div><dt>Added by {pct(penetration(snap))} penetration</dt><dd>{n0(added)}</dd></div>
      </dl>
      <LineChart
        title="Extra damage on one attack"
        series={[
          { key: 'blade', name: 'BotRK’s passive, after armor', look: blade, points: [[0, 0], [100, passiveDamage(ratio, health, armor).dealt]] },
          { key: 'bow', name: 'LDR’s penetration', look: bow, points: [[0, added], [100, added]] },
        ]}
        xLabel="Health left"
        yLabel="Damage"
        xMax={100}
        reverse
        formatX={(x) => `${Math.round(x)}%`}
        formatY={n0}
      />
      <Who />
      <Result>{now.dealt > added ? `At ${percent(share)} health the sword adds more.` : now.dealt < added ? `At ${percent(share)} health the bow adds more.` : `At ${percent(share)} health they add the same.`} Only one of these lines is flat.</Result>
    </Experiment>
  );
}

export function RangedPenalty() {
  const { snap } = useLetter();
  const [share, setShare] = useState(1);
  const [health, setHealth] = useState(4000);
  const [armor, setArmor] = useState(100);
  const { ranged, melee } = passiveShare(snap);
  const sides = [{ who: 'Melee', share: melee }, { who: 'Ranged', share: ranged }].map((x) => ({ ...x, dealt: passiveDamage(x.share, health * share, armor).dealt }));
  const cost = snap.items.find((i) => i.id === BOTRK)!.cost;
  return (
    <Experiment
      title="Same sword, same price"
      controls={
        <>
          <Slider label="Health they have left" value={share * 100} shown={percent(share)} min={1} max={100} onChange={(x) => setShare(x / 100)} />
          <Slider label="Their maximum health" value={health} shown={n0(health)} min={1000} max={10000} step={100} onChange={setHealth} />
          <Slider label="Their armor" value={armor} shown={n0(armor)} min={0} max={400} step={5} onChange={setArmor} />
        </>
      }
    >
      <div className="sides">
        {sides.map((x) => (
          <dl key={x.who}>
            <div className="lead"><dt>{x.who}</dt><dd>{pct(x.share)}</dd></div>
            <div><dt>Of current health</dt><dd>{n0(health * share)}</dd></div>
            <div><dt>Dealt after armor</dt><dd>{n0(x.dealt)}</dd></div>
            <div><dt>Price</dt><dd>{n0(cost)} gold</dd></div>
          </dl>
        ))}
      </div>
      <Result>You get <strong>{pct(1 - ranged / melee)} less</strong> from the passive. You pay 0% less for it.</Result>
    </Experiment>
  );
}

function PresetPicker({ value, onChange }: { value: number; onChange: (i: number) => void }) {
  const { meta } = useLetter();
  return <Select label="Enemy" value={String(value)} options={TARGET_PRESETS[meta.mode].map((p, i) => ({ value: String(i), label: `${p.label}: ${p.note}` }))} onChange={(v) => onChange(Number(v))} />;
}

/** Controlled: both builds are forced to one attack speed. */
export function SameSpeed() {
  const { meta, snap, you } = useLetter();
  const [preset, setPreset] = useState(3);
  const [speed, setSpeed] = useState(1.5);
  const [share, setShare] = useState(1);
  const options = run(scene(meta.patch, meta.mode, you, TARGET_PRESETS[meta.mode][preset].target, [LDR, BOTRK]), snap);
  const [bow, blade] = options.map((o) => hitAt(o, share));
  const gap = Math.abs(bow / blade - 1);
  const lead = bow === blade ? 'They are equal' : bow > blade ? `LDR leads by ${pct(bow / blade - 1, 1)}` : `BotRK leads by ${pct(blade / bow - 1, 1)}`;
  return (
    <Experiment
      title="Laboratory conditions: both attack equally fast"
      controls={
        <>
          <PresetPicker value={preset} onChange={setPreset} />
          <Slider label="Attacks per second, for both" value={speed} shown={speed.toFixed(2)} min={0.5} max={3} step={0.05} onChange={setSpeed} />
          <Slider label="Health they have left" value={share * 100} shown={percent(share)} min={1} max={100} onChange={(x) => setShare(x / 100)} />
        </>
      }
    >
      <Who />
      <table>
        <thead><tr><th scope="col">Next item</th><th scope="col">One attack</th><th scope="col">× speed</th><th scope="col">Damage per second</th></tr></thead>
        <tbody>
          {options.map((o, i) => <tr key={o.key}><th scope="row"><Icon id={o.key} snap={snap} size={24} />{o.name}</th><td>{n0([bow, blade][i])}</td><td>{speed.toFixed(2)}</td><td>{n0([bow, blade][i] * speed)}</td></tr>)}
        </tbody>
      </table>
      <Result>{lead}{gap > 0 && ' at this health'}. Move the speed as much as you like. That percentage will not.</Result>
    </Experiment>
  );
}

/** The purchase as the shop sells it, including BotRK's own attack speed. */
export function RealPurchase() {
  const { meta, snap, you } = useLetter();
  const [preset, setPreset] = useState(3);
  const s = scene(meta.patch, meta.mode, you, TARGET_PRESETS[meta.mode][preset].target, [LDR, BOTRK]);
  const options = run(s, snap);
  return (
    <Experiment title="The actual shop: BotRK keeps its attack speed" scenario={s} controls={<PresetPicker value={preset} onChange={setPreset} />}>
      <Who free />
      <div className="scroll">
        <table>
          <thead><tr><th scope="col">Next item</th><th scope="col">Attack speed</th><th scope="col">First attack</th><th scope="col">Attacks</th><th scope="col">Kill time</th></tr></thead>
          <tbody>
            {options.map((o) => (
              <tr key={o.key}>
                <th scope="row"><Icon id={o.key} snap={snap} size={24} />{o.name}</th>
                <td>{o.attackSpeed.toFixed(2)}{o.input.flurry && !o.attackSpeedCapped && `–${o.input.flurry.attacksPerSecond.toFixed(2)}`}{o.attackSpeedCapped && ' (cap)'}</td>
                <td>{n0(o.firstHit.total)}</td>
                <td>{n0(o.fight.attacks)}</td>
                <td>{secs(o.fight.timeToKill)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {options[0].input.flurry && <p className="caveat">Attack speed is shown without and with Yun Tal’s Flurry.</p>}
      <Result>{verdict(options, TARGET_PRESETS[meta.mode][preset].label.toLowerCase().replace(/^/, 'the '))}</Result>
    </Experiment>
  );
}

export function HighHealth() {
  const { meta, snap, you } = useLetter();
  const preset = TARGET_PRESETS[meta.mode][5].target;
  const [health, setHealth] = useState(preset.bonusHealth);
  const [armor, setArmor] = useState(preset.bonusArmor);
  const target = { ...preset, bonusHealth: health, bonusArmor: armor };
  const one = scene(meta.patch, meta.mode, you, target, [LDR, BOTRK]);
  const total = resolveTarget(one.target, snap);
  const natural = naturalTarget(one.target, snap);
  const name = snap.champions.find((c) => c.id === preset.id)!.name;
  const single = run(one, snap);
  const withBow = scene(meta.patch, meta.mode, { ...you, owned: [...you.owned, LDR] }, target, [BOTRK, KRAKEN]);
  const withBlade = scene(meta.patch, meta.mode, { ...you, owned: [...you.owned, BOTRK] }, target, [KRAKEN]);
  const passive = passiveDamage(passiveShare(snap).ranged, total.maxHealth, total.armor);
  return (
    <Experiment
      title={`A very large ${name}`}
      scenario={one}
      controls={
        <>
          <Slider label="Health from items" value={health} shown={`${n0(health)} (${n0(natural.health + health)} total)`} min={0} max={12000} step={100} onChange={setHealth} />
          <Slider label="Armor from items" value={armor} shown={`${n0(armor)} (${n0(natural.armor + armor)} total)`} min={0} max={300} step={5} onChange={setArmor} />
        </>
      }
    >
      <p>BotRK’s first hit adds {n0(passive.raw)} damage. His armor lets {n0(passive.dealt)} through.</p>
      <Who free />
      <h4>One more item</h4>
      <Race entries={single.map((option) => ({ option }))} />
      <Result>{verdict(single, 'him')}</Result>
      <h4>Two more items</h4>
      <Race
        entries={[
          ...run(withBow, snap).map((option) => ({ option, label: `LDR and ${option.name}`, ids: [LDR, option.key] })),
          ...run(withBlade, snap).map((option) => ({ option, label: `BotRK and ${option.name}`, ids: [BOTRK, option.key] })),
        ]}
      />
    </Experiment>
  );
}

/** Every preset and every build, so the letter cannot pick its favorites. */
export function Scoreboard() {
  const { meta, snap, you } = useLetter();
  const { rows, total, ldr, botrk, tie } = useMemo(() => scoreboard(snap, meta.patch, meta.mode, you.id), [snap, meta, you.id]);
  const name = snap.champions.find((c) => c.id === you.id)!.name;
  const score = [ldr && `LDR wins ${ldr}`, botrk && `BotRK wins ${botrk}`, tie && `${tie} ${tie === 1 ? 'is a tie' : 'are ties'}`].filter((x) => typeof x === 'string');
  return (
    <Experiment title="Where I am wrong">
      <p>{name} at level {LEVEL}, buying one more item. The same six enemies the comparator offers. Select a result to open that fight.</p>
      <div className="scroll">
        <table className="score">
          <thead><tr><th scope="col">Enemy</th>{BUILDS.map((b) => <th key={b.short} scope="col">Owns {b.short}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label}>
                <th scope="row">{r.label}<small>{r.note}</small></th>
                {r.cells.map((c) => (
                  <td key={c.build}>
                    <a className={c.winner === 1 ? 'a' : c.winner === -1 ? 'b' : undefined} href={comparatorLink(c.scenario)} target="_blank" rel="noreferrer" title={`LDR ${secs(c.ldr)}, BotRK ${secs(c.botrk)}`}>
                      <b>{c.winner === 1 ? 'LDR' : c.winner === -1 ? 'BotRK' : 'Tie'}</b>{c.winner !== 0 && <small>{pct(c.margin, c.margin < 0.1 ? 1 : 0)} sooner</small>}
                    </a>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Result>Of {total} fights, {listText(score)}.</Result>
    </Experiment>
  );
}

