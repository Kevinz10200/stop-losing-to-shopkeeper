import { useState } from 'react';
import type { Item, Snapshot } from '../data/schema';
import { missingDamage, UNSUPPORTED_ATTACKERS } from '../data/support';
import { RAW_KEY } from '../engine/compare';
import { purchaseConflict, toPurchase } from '../engine/items';
import { CUSTOM, MAX_BUILD, MAX_CANDIDATES, TARGET_PRESETS } from '../scenarios/scenario';
import type { OverrideField, Scenario } from '../scenarios/scenario';
import { naturalTarget, resolveAttacker, resolveOption, resolveTarget } from '../state/resolve';
import { LIMITS } from '../state/share';
import { n0 } from './format';
import type { Look } from './format';
import { Icon } from './Icon';
import { NumberField, Segmented, Select, Swatch } from './ui';

interface Props {
  s: Scenario;
  snap: Snapshot;
  look: Record<string, Look>;
  update: (change: (s: Scenario) => Scenario) => void;
}

export function Setup(props: Props) {
  return (
    <aside className="setup" aria-label="Scenario">
      <TargetPanel {...props} />
      <AttackerPanel {...props} />
      <OptionsPanel {...props} />
    </aside>
  );
}

function TargetPanel({ s, snap, update }: Props) {
  const t = s.target;
  const natural = naturalTarget(t, snap);
  const now = resolveTarget(t, snap);
  const set = (change: Partial<Scenario['target']>) => update((x) => ({ ...x, target: { ...x.target, ...change } }));
  return (
    <section className="panel" aria-labelledby="target-h">
      <h2 id="target-h">Target</h2>
      <div className="presets" role="group" aria-label="Target presets">
        {TARGET_PRESETS.map((p) => {
          const on = (Object.keys(p.target) as (keyof typeof p.target)[]).every((k) => t[k] === p.target[k]);
          return (
            <button key={p.label} type="button" title={p.note} aria-pressed={on} onClick={() => set(p.target)}>{p.label}</button>
          );
        })}
      </div>
      <div className="row">
        <Select
          label="Champion"
          value={t.id}
          onChange={(id) => set({ id })}
          options={[{ value: CUSTOM, label: 'Custom target' }, ...snap.champions.map((c) => ({ value: c.id, label: c.name }))]}
        />
        {t.id !== CUSTOM && <NumberField label="Level" value={t.level} limits={LIMITS.level} digits={0} onChange={(n) => set({ level: Math.round(n) })} />}
      </div>
      {t.id === CUSTOM && (
        <div className="row">
          <NumberField label="Base health" value={t.custom.health} step={100} limits={LIMITS.health} onChange={(health) => set({ custom: { ...t.custom, health } })} />
          <NumberField label="Base armor" value={t.custom.armor} step={5} limits={LIMITS.armor} onChange={(armor) => set({ custom: { ...t.custom, armor } })} />
        </div>
      )}
      <div className="row">
        <NumberField label="Max health" value={now.maxHealth} digits={0} step={100} limits={LIMITS.health} onChange={(n) => set({ bonusHealth: n - natural.health })} />
        <NumberField label="Total armor" value={now.armor} step={5} limits={LIMITS.armor} onChange={(n) => set({ bonusArmor: n - natural.armor })} />
      </div>
      <p className="note">
        Without items: {n0(natural.health)} health and {natural.armor.toFixed(1)} armor. Anything above that health counts as bonus health for Giant Slayer (now {n0(Math.max(0, now.bonusHealth))}).
      </p>
      {(t.bonusHealth !== 0 || t.bonusArmor !== 0) && (
        <button type="button" className="link" onClick={() => set({ bonusHealth: 0, bonusArmor: 0 })}>Remove bonus health and armor</button>
      )}
    </section>
  );
}

function AttackerPanel({ s, snap, update }: Props) {
  const a = s.attacker;
  const set = (change: Partial<Scenario['attacker']>) => update((x) => ({ ...x, attacker: { ...x.attacker, ...change } }));
  const owned = a.build.map((id) => snap.items.find((i) => i.id === id)!);
  const ranged = resolveAttacker(s, snap).ranged;
  const excluded = snap.champions.filter((c) => c.id in UNSUPPORTED_ATTACKERS);
  return (
    <section className="panel" aria-labelledby="attacker-h">
      <h2 id="attacker-h">Attacker</h2>
      <div className="row">
        <Select
          label="Champion"
          value={a.id}
          onChange={(id) => set({ id })}
          options={[
            { value: CUSTOM, label: 'Custom attacker' },
            ...snap.champions.map((c) => ({ value: c.id, label: c.name + (c.id in UNSUPPORTED_ATTACKERS ? ' (not supported)' : ''), disabled: c.id in UNSUPPORTED_ATTACKERS })),
          ]}
        />
        {a.id !== CUSTOM && <NumberField label="Level" value={a.level} limits={LIMITS.level} digits={0} onChange={(n) => set({ level: Math.round(n) })} />}
      </div>
      {a.id === CUSTOM && (
        <div className="row">
          <NumberField label="Base attack damage" value={a.custom.ad} limits={LIMITS.ad} onChange={(ad) => set({ custom: { ...a.custom, ad } })} />
          <NumberField label="Base attack speed" value={a.custom.attackSpeed} step={0.01} digits={3} limits={LIMITS.baseAttackSpeed} onChange={(attackSpeed) => set({ custom: { ...a.custom, attackSpeed } })} />
        </div>
      )}
      <h3>Items already owned</h3>
      <ul className="build">
        {owned.map((i) => (
          <li key={i.id}>
            <Icon id={i.id} snap={snap} />
            <span>
              {i.name}
              {missingDamage(i) && <small>{missingDamage(i)}</small>}
            </span>
            <button type="button" className="remove" aria-label={`Remove ${i.name}`} onClick={() => set({ build: a.build.filter((x) => x !== i.id) })}>×</button>
          </li>
        ))}
        {owned.length === 0 && <li className="empty">None</li>}
      </ul>
      {a.build.length < MAX_BUILD && (
        <ItemPicker label="Add to build" items={snap.items} blocked={(i) => purchaseConflict(toPurchase(i), owned.map(toPurchase))} onPick={(id) => set({ build: [...a.build, id] })} />
      )}
      <details>
        <summary>Runes, stacks and range</summary>
        <div className="row three">
          <NumberField label="Extra AD" value={a.extra.ad} limits={LIMITS.ad} onChange={(ad) => set({ extra: { ...a.extra, ad } })} />
          <NumberField label="Attack speed" percent value={a.extra.attackSpeed} limits={LIMITS.attackSpeed} onChange={(attackSpeed) => set({ extra: { ...a.extra, attackSpeed } })} />
          <NumberField label="Crit chance" percent value={a.extra.critChance} limits={LIMITS.critChance} onChange={(critChance) => set({ extra: { ...a.extra, critChance } })} />
        </div>
        <Segmented
          label={`Item effects used: ${ranged ? 'ranged' : 'melee'}`}
          value={a.range}
          onChange={(range) => set({ range })}
          options={[{ value: 'auto', label: 'By champion' }, { value: 'ranged', label: 'Ranged' }, { value: 'melee', label: 'Melee' }]}
        />
        <p className="note">Not supported as attackers: {excluded.map((c) => `${c.name} (${UNSUPPORTED_ATTACKERS[c.id]})`).join('; ')}.</p>
      </details>
    </section>
  );
}

const EDITABLE: { field: OverrideField; label: string; percent?: boolean }[] = [
  { field: 'ad', label: 'Attack damage' },
  { field: 'attackSpeed', label: 'Attack speed', percent: true },
  { field: 'critChance', label: 'Crit chance', percent: true },
  { field: 'armorPen', label: 'Armor penetration', percent: true },
  { field: 'onHit', label: 'Current health on-hit', percent: true },
  { field: 'giantSlayer', label: 'Max Giant Slayer', percent: true },
  { field: 'cost', label: 'Cost' },
];

function OptionsPanel({ s, snap, look, update }: Props) {
  const build = s.attacker.build.map((id) => toPurchase(snap.items.find((i) => i.id === id)!));
  const ranged = resolveAttacker(s, snap).ranged;
  return (
    <section className="panel" aria-labelledby="options-h">
      <h2 id="options-h">Next item to compare</h2>
      <ul className="options">
        {s.candidates.map((key) => {
          const p = resolveOption(key, s, snap);
          const conflict = purchaseConflict(p, build);
          const item = snap.items.find((i) => i.id === key);
          const edits = s.overrides[key];
          const value = (f: OverrideField): number => {
            if (f === 'cost') return p.cost;
            if (f === 'onHit') return p.passives.currentHealthOnHit?.[ranged ? 'ranged' : 'melee'] ?? 0;
            if (f === 'giantSlayer') return p.passives.giantSlayer?.maxBonus ?? 0;
            return p.stats[f];
          };
          const edit = (f: OverrideField, n: number) =>
            update((x) =>
              key === RAW_KEY
                ? { ...x, raw: { ...x.raw, [f]: n } }
                : { ...x, overrides: { ...x.overrides, [key]: { ...x.overrides[key], [f]: n } } },
            );
          const fields = EDITABLE.filter(({ field }) => {
            if (key === RAW_KEY) return ['ad', 'attackSpeed', 'critChance', 'cost'].includes(field);
            if (field === 'onHit') return p.passives.currentHealthOnHit;
            if (field === 'giantSlayer') return p.passives.giantSlayer;
            return true;
          });
          const remark = conflict ?? (item && missingDamage(item));
          return (
            <li key={key}>
              <details>
                <summary>
                  <Swatch look={look[key]} />
                  <span>
                    {p.name}
                    {edits && <em> (edited)</em>}
                    <small>{n0(p.cost)} gold{remark ? `. ${remark}` : ''}</small>
                  </span>
                </summary>
                <div className="row">
                  {fields.map(({ field, label, percent }) => (
                    <NumberField key={field} label={label} percent={percent} value={value(field)} limits={LIMITS[field]} onChange={(n) => edit(field, n)} />
                  ))}
                </div>
                <div className="actions">
                  {edits && (
                    <button type="button" className="link" onClick={() => update((x) => ({ ...x, overrides: Object.fromEntries(Object.entries(x.overrides).filter(([k]) => k !== key)) }))}>
                      Restore patch values
                    </button>
                  )}
                  {s.candidates.length > 1 && (
                    <button type="button" className="link" onClick={() => update((x) => ({ ...x, candidates: x.candidates.filter((k) => k !== key) }))}>Remove from comparison</button>
                  )}
                </div>
              </details>
            </li>
          );
        })}
      </ul>
      {s.candidates.length < MAX_CANDIDATES && (
        <ItemPicker
          label="Add an option"
          items={snap.items}
          extra={s.candidates.includes(RAW_KEY) ? undefined : { id: RAW_KEY, name: 'Raw stats (custom)' }}
          blocked={(i) => (s.candidates.includes(i.id) ? 'Already compared' : purchaseConflict(toPurchase(i), build))}
          onPick={(id) => update((x) => ({ ...x, candidates: [...x.candidates, id] }))}
        />
      )}
      <Segmented
        label="Compare by"
        value={s.goldMode}
        onChange={(goldMode) => update((x) => ({ ...x, goldMode }))}
        options={[{ value: 'slot', label: 'Equal slot' }, { value: 'gold', label: 'Equal gold' }]}
      />
      <p className="note">
        {s.goldMode === 'slot'
          ? 'Each option fills one slot, whatever it costs.'
          : `Cheaper options get attack damage for the gold they save, at ${snap.rules.goldPerAd} gold per point (the Long Sword rate).`}
      </p>
    </section>
  );
}

interface PickerProps {
  label: string;
  items: Item[];
  extra?: { id: string; name: string };
  blocked: (i: Item) => string | null;
  onPick: (id: string) => void;
}

function ItemPicker({ label, items, extra, blocked, onPick }: PickerProps) {
  const [value, setValue] = useState('');
  return (
    <div className="picker">
      <Select
        label={label}
        value={value}
        onChange={setValue}
        options={[
          { value: '', label: 'Choose an item' },
          ...(extra ? [{ value: extra.id, label: extra.name }] : []),
          ...items.map((i) => ({ value: i.id, label: `${i.name} (${i.cost})`, disabled: blocked(i) !== null })),
        ]}
      />
      <button
        type="button"
        disabled={!value}
        onClick={() => {
          onPick(value);
          setValue('');
        }}
      >
        Add
      </button>
    </div>
  );
}
