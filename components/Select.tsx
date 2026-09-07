'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';

export type Option = { value: string; label: string };

function IconChevron() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
         strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}
function IconCheck() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
         strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}

/**
 * A searchable select. A native <select> with forty options is a poor
 * experience on a phone — an unsearchable OS wheel — so this renders a
 * popover on desktop and a bottom sheet on mobile, both filterable.
 */
export default function Select({
  options,
  value,
  onChange,
  placeholder = 'Select…',
  id,
}: {
  options: Option[];
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  id?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();

  const selected = options.find((o) => o.value === value);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const i = options.findIndex((o) => o.value === value);
    setActive(i > 0 ? i : 0);
    // Focusing immediately on mobile can jump the viewport; a tick avoids it.
    const t = setTimeout(() => inputRef.current?.focus(), 40);
    return () => clearTimeout(t);
  }, [open, options, value]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-i="${active}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) return setOpen(true);
      setActive((a) => Math.min(a + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      if (open && filtered[active]) {
        e.preventDefault();
        pick(filtered[active].value);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div className="sel" ref={wrapRef} onKeyDown={onKey}>
      <button
        type="button"
        id={id}
        className={`seltrigger${open ? ' open' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
      >
        <span className={selected ? 'selval' : 'selval empty'}>
          {selected ? selected.label : placeholder}
        </span>
        <span className="selchev"><IconChevron /></span>
      </button>

      {open && (
        <>
          <div className="selscrim" onClick={() => setOpen(false)} />
          <div className="selpanel" role="dialog">
            <div className="selsearch">
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                placeholder="Type to filter…"
                aria-label="Filter options"
                aria-autocomplete="list"
                aria-controls={listId}
              />
              <button
                type="button"
                className="seldone"
                onClick={() => setOpen(false)}
                aria-label="Close"
              >
                Done
              </button>
            </div>

            <ul className="sellist" id={listId} role="listbox" ref={listRef}>
              {filtered.length === 0 && <li className="selempty">No match for “{query}”</li>}
              {filtered.map((o, i) => (
                <li key={o.value}>
                  <button
                    type="button"
                    data-i={i}
                    role="option"
                    aria-selected={o.value === value}
                    className={`selopt${i === active ? ' active' : ''}${
                      o.value === value ? ' chosen' : ''
                    }`}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => pick(o.value)}
                  >
                    <span>{o.label}</span>
                    {o.value === value && <span className="selcheck"><IconCheck /></span>}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
