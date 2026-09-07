'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

export type PrintItem = {
  id: string;
  book: 'interview' | 'dsa';
  order: number;
  title: string;
  words: number;
  pages: number;
};

const PRESETS: { key: string; label: string; hint: string; pick: (i: PrintItem) => boolean }[] = [
  {
    key: 'core',
    label: 'Rehearsal pack',
    hint: 'The pages worth carrying — intro, the JD questions, both projects, interview day',
    pick: (i) =>
      i.book === 'interview' && ['intro', 'jd', 'project', 'onsite', 'day'].includes(i.id.split('/')[1]),
  },
  {
    key: 'jd',
    label: 'This job only',
    hint: 'Must-know JD questions plus the wider set for the role',
    pick: (i) => i.book === 'interview' && ['jd', 'jd-questions'].includes(i.id.split('/')[1]),
  },
  { key: 'interview', label: 'Interview book', hint: 'All 19 interview sections', pick: (i) => i.book === 'interview' },
  { key: 'dsa', label: 'DSA book', hint: 'All 20 DSA sections', pick: (i) => i.book === 'dsa' },
  { key: 'all', label: 'Everything', hint: 'Both books, front to back', pick: () => true },
];

export default function PrintPicker({ items }: { items: PrintItem[] }) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [ready, setReady] = useState(false);

  // Restore the last selection so a reprint does not mean re-ticking 20 boxes.
  useEffect(() => {
    let next: Set<string> | null = null;

    // ?pick=<preset> wins, so a PDF can be generated headlessly without clicking.
    const wanted = new URLSearchParams(window.location.search).get('pick');
    const preset = wanted ? PRESETS.find((p) => p.key === wanted) : null;
    if (preset) next = new Set(items.filter(preset.pick).map((i) => i.id));

    if (!next) {
      try {
        const raw = localStorage.getItem('print-pick');
        if (raw) next = new Set(JSON.parse(raw) as string[]);
      } catch {}
    }
    setPicked(next ?? new Set(items.filter(PRESETS[0].pick).map((i) => i.id)));
    setReady(true);
  }, [items]);

  // The articles are already in the DOM; picking just decides what reaches paper.
  useEffect(() => {
    if (!ready) return;
    document.querySelectorAll<HTMLElement>('article[data-print-id]').forEach((el) => {
      el.hidden = !picked.has(el.dataset.printId!);
    });
    try {
      localStorage.setItem('print-pick', JSON.stringify([...picked]));
    } catch {}
  }, [picked, ready]);

  const toggle = useCallback((id: string) => {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const applyPreset = useCallback(
    (fn: (i: PrintItem) => boolean) => setPicked(new Set(items.filter(fn).map((i) => i.id))),
    [items]
  );

  const { pages, words } = useMemo(() => {
    let pages = 0;
    let words = 0;
    for (const i of items)
      if (picked.has(i.id)) {
        pages += i.pages;
        words += i.words;
      }
    return { pages, words };
  }, [items, picked]);

  const books = useMemo(
    () =>
      [
        { key: 'interview' as const, label: 'Interview book' },
        { key: 'dsa' as const, label: 'DSA book' },
      ].map((b) => ({ ...b, list: items.filter((i) => i.book === b.key) })),
    [items]
  );

  return (
    <div className="printbar">
      <header className="pbhead">
        <div>
          <h1>Print / save as PDF</h1>
          <p>
            Tick what you want on paper, then print. Choose <b>Save as PDF</b> as the destination and take
            that one file to the shop — it prints double-sided far cheaper than a photocopy.
          </p>
        </div>
        <div className="pbcount">
          <b>{pages}</b>
          <span>pages approx · {words.toLocaleString()} words</span>
          <em>{Math.ceil(pages / 2)} sheets double-sided</em>
        </div>
      </header>

      <div className="pbpresets">
        {PRESETS.map((p) => (
          <button key={p.key} type="button" onClick={() => applyPreset(p.pick)} title={p.hint}>
            {p.label}
          </button>
        ))}
        <button type="button" className="clear" onClick={() => setPicked(new Set())}>
          Clear
        </button>
      </div>

      <div className="pbgrid">
        {books.map((b) => (
          <section key={b.key}>
            <h2>{b.label}</h2>
            <ul>
              {b.list.map((i) => (
                <li key={i.id}>
                  <label>
                    <input type="checkbox" checked={picked.has(i.id)} onChange={() => toggle(i.id)} />
                    <span className="n">{String(i.order).padStart(2, '0')}</span>
                    <span className="t">{i.title}</span>
                    <span className="p">{i.pages}p</span>
                  </label>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <div className="pbgo">
        <button type="button" onClick={() => window.print()} disabled={pages === 0}>
          Print {pages > 0 ? `${pages} pages` : ''}
        </button>
        <p>
          In the print dialog: <b>A4</b>, margins <b>Default</b>, tick <b>Background graphics</b> off, and
          two-sided if your printer offers it.
        </p>
      </div>
    </div>
  );
}
