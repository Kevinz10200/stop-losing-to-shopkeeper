import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { DASHES } from './format';
import type { Look } from './format';
import { StatIcon } from './StatIcon';
import type { StatKind } from './StatIcon';

interface NumberFieldProps {
  label: string;
  value: number;
  limits: readonly [number, number];
  onChange: (n: number) => void;
  /** Shows and edits a fraction as a percentage. */
  percent?: boolean;
  step?: number;
  digits?: number;
  icon?: StatKind;
  /** Puts the icon in the field instead of showing the label. The label stays as the accessible name and tooltip. */
  iconOnly?: boolean;
}

/** Keeps half-typed text locally and only reports valid numbers. */
export function NumberField({ label, value, limits, onChange, percent, step = 1, digits = 1, icon, iconOnly }: NumberFieldProps) {
  const id = useId();
  const scale = percent ? 100 : 1;
  const shown = String(Number((value * scale).toFixed(digits)));
  const [draft, setDraft] = useState<string | null>(null);
  const [min, max] = limits;
  const parse = (text: string) => (text.trim() === '' ? NaN : Number(text) / scale);
  const ok = (n: number) => n >= min && n <= max;
  const bad = draft !== null && !ok(parse(draft));
  return (
    <div className="field">
      <label htmlFor={id} className={iconOnly ? 'hidden' : undefined}>{icon && !iconOnly && <StatIcon kind={icon} />}{label}</label>
      <span className={`input${iconOnly ? ' icon-only' : ''}`} title={iconOnly ? label : undefined}>
        {icon && iconOnly && <StatIcon kind={icon} />}
        <input
          id={id}
          type="number"
          inputMode="decimal"
          value={draft ?? shown}
          step={step}
          min={min * scale}
          max={max * scale}
          aria-invalid={bad}
          aria-describedby={bad ? `${id}-error` : undefined}
          onChange={(e) => {
            setDraft(e.target.value);
            const n = parse(e.target.value);
            if (ok(n)) onChange(n);
          }}
          onBlur={() => setDraft(null)}
        />
        {percent && <span className="unit" aria-hidden="true">%</span>}
      </span>
      {bad && <small id={`${id}-error`} className="error">Enter {min * scale} to {(max * scale).toLocaleString('en-US')}</small>}
    </div>
  );
}

interface SelectProps<T extends string> {
  label: string;
  value: T;
  options: { value: T; label: string; disabled?: boolean }[];
  onChange: (v: T) => void;
}

export function Select<T extends string>({ label, value, options, onChange }: SelectProps<T>) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>{o.label}</option>
        ))}
      </select>
    </div>
  );
}

export function Segmented<T extends string>({ label, value, options, onChange }: SelectProps<T>) {
  const name = useId();
  return (
    <fieldset className="segmented">
      <legend>{label}</legend>
      <div>
        {options.map((o) => (
          <label key={o.value}>
            <input type="radio" name={name} checked={o.value === value} onChange={() => onChange(o.value)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Swatch({ look }: { look: Look }) {
  return (
    <svg className="swatch" width="26" height="8" aria-hidden="true">
      <line x1="1" x2="25" y1="4" y2="4" stroke={look.color} strokeWidth="3" strokeDasharray={look.dash || DASHES[0]} />
    </svg>
  );
}

export function Section({ id, title, intro, children }: { id: string; title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="panel">
      <h2 id={id}>{title}</h2>
      {intro && <p className="intro">{intro}</p>}
      {children}
    </section>
  );
}
