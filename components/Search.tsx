'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';

type Entry = {
  book: string;
  bookShort: string;
  slug: string;
  title: string;
  order: number;
  text: string;
};

function snippet(text: string, query: string) {
  const i = text.toLowerCase().indexOf(query.toLowerCase());
  if (i === -1) return text.slice(0, 150) + '…';
  const start = Math.max(0, i - 70);
  const raw = text.slice(start, start + 190);
  const idx = raw.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return (start ? '…' : '') + raw + '…';
  return (
    <>
      {start ? '…' : ''}
      {raw.slice(0, idx)}
      <mark>{raw.slice(idx, idx + query.length)}</mark>
      {raw.slice(idx + query.length)}…
    </>
  );
}

export default function Search({ onClose }: { onClose: () => void }) {
  const [index, setIndex] = useState<Entry[] | null>(null);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    fetch('/search-index.json')
      .then((r) => r.json())
      .then(setIndex)
      .catch(() => setIndex([]));
  }, []);

  const results = useMemo(() => {
    if (!index || q.trim().length < 2) return [];
    const needle = q.trim().toLowerCase();
    return index
      .map((e) => {
        const inTitle = e.title.toLowerCase().includes(needle);
        const pos = e.text.toLowerCase().indexOf(needle);
        if (!inTitle && pos === -1) return null;
        return { e, score: (inTitle ? 1000 : 0) + (pos === -1 ? 0 : 500 - Math.min(pos, 500)) };
      })
      .filter(Boolean)
      .sort((a, b) => b!.score - a!.score)
      .slice(0, 24)
      .map((r) => r!.e);
  }, [index, q]);

  useEffect(() => setSel(0), [q]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSel((s) => Math.min(s + 1, results.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSel((s) => Math.max(s - 1, 0));
      } else if (e.key === 'Enter' && results[sel]) {
        const r = results[sel];
        window.location.href = `/${r.book}/${r.slug}`;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [results, sel]);

  return (
    <div className="searchwrap" onClick={onClose} role="dialog" aria-modal="true" aria-label="Search">
      <div className="searchbox" onClick={(e) => e.stopPropagation()}>
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search every section — escrow, closures, indexing, salary…"
          aria-label="Search"
        />
        <div className="results">
          {q.trim().length < 2 ? (
            <p className="empty">
              {index === null ? 'Loading index…' : 'Type at least two characters.'}
            </p>
          ) : results.length === 0 ? (
            <p className="empty">No matches for “{q}”.</p>
          ) : (
            results.map((r, i) => (
              <Link
                key={`${r.book}-${r.slug}`}
                href={`/${r.book}/${r.slug}`}
                className={i === sel ? 'sel' : undefined}
                onClick={onClose}
                onMouseEnter={() => setSel(i)}
              >
                <div className="rt">
                  {r.title}
                  <span
                    className="rb"
                    style={{ color: r.book === 'dsa' ? 'var(--dsa)' : 'var(--accent)' }}
                  >
                    {r.bookShort}
                  </span>
                </div>
                <div className="rx">{snippet(r.text, q.trim())}</div>
              </Link>
            ))
          )}
        </div>
        <div className="searchhint">
          <span>↑↓ navigate</span>
          <span>↵ open</span>
          <span>esc close</span>
        </div>
      </div>
    </div>
  );
}
