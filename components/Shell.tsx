'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import Search from './Search';

export type NavBook = {
  key: string;
  /** Unique id when two menu blocks share one book key (Java sits in the interview book). */
  id?: string;
  short: string;
  accent: string;
  /** One short line under the level title (e.g. "Start here: write code"). */
  hint?: string;
  /** A level can mix books, so each section may carry its own book key for the link. */
  sections: { slug: string; title: string; order: number; group?: string; blurb?: string; book?: string }[];
};

const SIZES = [
  { key: 's', cls: 's1', label: 'small' },
  { key: 'm', cls: 's2', label: 'medium' },
  { key: 'l', cls: 's3', label: 'large' },
] as const;

function IconMenu() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M3 6h18M3 12h18M3 18h18" />
    </svg>
  );
}
function IconNote() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 4h13l3 3v13H4z" />
      <path d="M8 9h7M8 13h7M8 17h4" />
    </svg>
  );
}
function IconPrint() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 9V3h12v6" />
      <path d="M6 18H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2" />
      <path d="M6 14h12v7H6z" />
    </svg>
  );
}
function IconSearch() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  );
}
function IconTheme() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z" />
    </svg>
  );
}

function NavList({ nav, onNavigate }: { nav: NavBook[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <>
      {nav.map((book) => (
        <div className="group" key={book.id ?? book.key} style={{ '--lvl': book.accent } as React.CSSProperties}>
          <p className="grouptitle">
            <span className="dot" style={{ background: book.accent }} />
            {book.short}
          </p>
          {book.hint ? <p className="lvlhint">{book.hint}</p> : null}
          <ol>
            {book.sections.map((s, i) => {
              const href = `/${s.book ?? book.key}/${s.slug}`;
              const newGroup = s.group && s.group !== book.sections[i - 1]?.group;
              return (
                <li key={s.slug}>
                  {newGroup ? <p className="navsub">{s.group}</p> : null}
                  <Link
                    href={href}
                    className={pathname === href ? 'on' : undefined}
                    onClick={onNavigate}
                  >
                    <span className="n">{String(s.order).padStart(2, '0')}</span>
                    <span className="nt">
                      <span className="tt">{s.title}</span>
                      {s.blurb ? <span className="bl">{s.blurb}</span> : null}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>
      ))}
    </>
  );
}

export default function Shell({
  nav,
  children,
}: {
  nav: NavBook[];
  children: React.ReactNode;
}) {
  const [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState(false);
  const [top, setTop] = useState(false);
  const [size, setSize] = useState<string>('m');
  const pathname = usePathname();

  useEffect(() => setDrawer(false), [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearch((v) => !v);
      }
      if (e.key === 'Escape') {
        setSearch(false);
        setDrawer(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const onScroll = () => setTop(window.scrollY > 700);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = drawer || search ? 'hidden' : '';
  }, [drawer, search]);

  useEffect(() => {
    try {
      setSize(localStorage.getItem('read-size') || 'm');
    } catch {}
  }, []);

  const pickSize = useCallback((s: string) => {
    setSize(s);
    document.documentElement.setAttribute('data-size', s);
    try {
      localStorage.setItem('read-size', s);
    } catch {}
  }, []);

  const toggleTheme = useCallback(() => {
    const root = document.documentElement;
    const current =
      root.getAttribute('data-theme') ??
      (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    const next = current === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);

    // Keep the browser chrome (phone status bar, tab strip) in step.
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', next === 'dark' ? '#1A1B1D' : '#FAF8F3');

    try {
      localStorage.setItem('theme', next);
    } catch {}
  }, []);

  return (
    <>
      <header className="topbar">
        <button
          className="iconbtn menubtn"
          onClick={() => setDrawer(true)}
          aria-label="Open contents"
        >
          <IconMenu />
        </button>

        <Link href="/" className="brand">
          Interview <span>Prep</span>
        </Link>

        <span className="spacer" />

        <span className="sizectl" role="group" aria-label="Reading size">
          {SIZES.map(({ key, cls, label }) => (
            <button
              key={key}
              className="iconbtn"
              aria-pressed={size === key}
              aria-label={`Reading size: ${label}`}
              onClick={() => pickSize(key)}
            >
              <span className={cls}>A</span>
            </button>
          ))}
        </span>

        <Link href="/notes" className="iconbtn" aria-label="Notes"><IconNote /><span className="label">Notes</span></Link>
        <Link href="/print" className="iconbtn" aria-label="Print or save as PDF"><IconPrint /><span className="label">Print</span></Link>
        <button className="iconbtn" onClick={() => setSearch(true)} aria-label="Search">
          <IconSearch />
          <span className="label">Search</span>
          <kbd className="kbd">⌘K</kbd>
        </button>
        <button className="iconbtn" onClick={toggleTheme} aria-label="Toggle theme">
          <IconTheme />
        </button>
      </header>

      {drawer && (
        <>
          <div className="drawer-backdrop" onClick={() => setDrawer(false)} />
          <nav className="drawer" aria-label="Contents">
            <div className="drawerhead">
              <Link href="/" className="brand" onClick={() => setDrawer(false)}>
                Interview <span>Prep</span>
              </Link>
              <button
                className="iconbtn"
                onClick={() => setDrawer(false)}
                aria-label="Close contents"
              >
                Close
              </button>
            </div>
            <NavList nav={nav} onNavigate={() => setDrawer(false)} />

            {/* Notes and Print live here on a phone, where the top bar has no
                room for them without overflowing the viewport. */}
            <div className="drawerfoot">
              <Link href="/notes" onClick={() => setDrawer(false)}>
                <IconNote />
                Notes
              </Link>
              <Link href="/print" onClick={() => setDrawer(false)}>
                <IconPrint />
                Print / PDF
              </Link>
            </div>
          </nav>
        </>
      )}

      <div className="layout">
        <nav className="sidebar" aria-label="Contents">
          <NavList nav={nav} />
        </nav>
        <main className="content">{children}</main>
      </div>

      {search && <Search onClose={() => setSearch(false)} />}

      <button
        className={`totop${top ? ' show' : ''}`}
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        aria-label="Back to top"
      >
        ↑ top
      </button>
    </>
  );
}
