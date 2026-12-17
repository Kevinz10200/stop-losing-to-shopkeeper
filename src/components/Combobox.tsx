import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { search } from './search';

export interface ComboOption {
  value: string;
  label: string;
  /** Small text on the right, such as a cost or why the option is blocked. */
  note?: string;
  disabled?: boolean;
}

interface Props {
  label: string;
  options: ComboOption[];
  /** Leave out for a picker that only adds things. */
  value?: string;
  placeholder?: string;
  hideLabel?: boolean;
  icon: (value: string) => ReactNode;
  onChange: (value: string) => void;
}

/** Text field that filters a list. Typing searches; arrows, Enter and Escape work as in a native list. */
export function Combobox({ label, options, value, placeholder, hideLabel, icon, onChange }: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const current = options.find((o) => o.value === value);
  const shown = useMemo(() => search(options, query), [options, query]);

  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [open, active, shown]);

  const firstUsable = (found: ComboOption[]) => Math.max(0, found.findIndex((o) => !o.disabled));
  const show = () => {
    if (open) return;
    setOpen(true);
    setQuery('');
    setActive(current ? options.indexOf(current) : firstUsable(options));
  };
  const close = () => {
    setOpen(false);
    setQuery('');
  };
  const choose = (o: ComboOption | undefined) => {
    if (!o || o.disabled) return;
    onChange(o.value);
    close();
  };
  const step = (from: number, dir: 1 | -1) => {
    for (let i = from + dir; i >= 0 && i < shown.length; i += dir) if (!shown[i].disabled) return i;
    return from;
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (open) setActive(step(active, e.key === 'ArrowDown' ? 1 : -1));
      else show();
    } else if (e.key === 'Enter' && open) {
      e.preventDefault();
      choose(shown[active]);
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      close();
    }
  };

  return (
    <div className="field combo">
      <label htmlFor={id} className={hideLabel ? 'hidden' : undefined}>{label}</label>
      <div className="combo-box">
        {current && !query && <span className="combo-icon">{icon(current.value)}</span>}
        <input
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          spellCheck={false}
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && shown[active] ? `${id}-${active}` : undefined}
          className={current && !query ? 'with-icon' : undefined}
          value={open ? query : (current?.label ?? '')}
          placeholder={open ? (current?.label ?? 'Type to search') : placeholder}
          onFocus={show}
          onClick={show}
          onBlur={close}
          onKeyDown={onKeyDown}
          onChange={(e) => {
            setOpen(true);
            setQuery(e.target.value);
            setActive(firstUsable(search(options, e.target.value)));
          }}
        />
        {open && (
          // Keeps focus in the field, so a click is not lost to the blur that closes the list.
          <div className="combo-list" onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()}>
            <ul id={`${id}-list`} role="listbox" aria-label={label} ref={list}>
              {shown.map((o, i) => (
                <li
                  key={o.value}
                  id={`${id}-${i}`}
                  role="option"
                  aria-selected={o.value === value}
                  aria-disabled={o.disabled}
                  className={i === active ? 'active' : undefined}
                  onPointerMove={() => !o.disabled && setActive(i)}
                  onClick={() => choose(o)}
                >
                  {icon(o.value)}
                  <span>
                    {o.label}
                    {o.note && <small>{o.note}</small>}
                  </span>
                </li>
              ))}
            </ul>
            {shown.length === 0 && <p role="status">No match for “{query}”</p>}
          </div>
        )}
      </div>
    </div>
  );
}
