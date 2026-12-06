'use client';

import { useCallback, useEffect, useState } from 'react';

type Topic = { id: string; title: string; count: number };

const slug = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

/**
 * Turns one very long section into something you can navigate.
 *
 * The MERN section is 210 answers — about 160,000 pixels tall on a phone,
 * which is minutes of scrolling to reach MongoDB. This wraps everything
 * under each <h3> in a collapsible block, collapses them on small screens,
 * and adds a picker that jumps straight to a topic.
 *
 * The content arrives as injected HTML, so the structure is built here
 * after render rather than baked into every content file.
 */
export default function TopicNav() {
  const [topics, setTopics] = useState<Topic[]>([]);
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');

  useEffect(() => {
    const book = document.querySelector<HTMLElement>('.book');
    if (!book) return;

    const heads = [...book.querySelectorAll<HTMLElement>(':scope > h3')];
    if (heads.length < 2) return;

    const found: Topic[] = [];

    heads.forEach((head, i) => {
      // Everything up to the next h3 belongs to this topic.
      const body = document.createElement('div');
      body.className = 'topicbody';
      const moved: Element[] = [];
      let node = head.nextElementSibling;
      while (node && node.tagName !== 'H3') {
        moved.push(node);
        node = node.nextElementSibling;
      }
      moved.forEach((el) => body.append(el));
      head.after(body);

      const id = head.id || slug(head.textContent || `topic-${i}`);
      head.id = id;
      const count = body.querySelectorAll('.qa, ol.qonly > li').length;
      found.push({ id, title: head.textContent?.trim() || `Topic ${i + 1}`, count });

      // A heading is now a control, so it needs to behave like one.
      head.classList.add('topichead');
      head.setAttribute('role', 'button');
      head.setAttribute('tabindex', '0');
      body.id = `${id}-body`;
      head.setAttribute('aria-controls', body.id);

      // Every topic starts closed; tap a heading to open it.
      const expanded = false;
      head.setAttribute('aria-expanded', String(expanded));
      body.hidden = !expanded;

      const toggle = () => {
        const nowOpen = head.getAttribute('aria-expanded') !== 'true';
        head.setAttribute('aria-expanded', String(nowOpen));
        body.hidden = !nowOpen;
        if (!nowOpen) head.scrollIntoView({ block: 'nearest' });
      };
      head.addEventListener('click', toggle);
      head.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggle();
        }
      });
    });

    setTopics(found);
    setCurrent(found[0]?.id ?? '');

    // Open topic headings stick just under the section toolbar, so the CSS needs its height.
    const tools = document.querySelector<HTMLElement>('.sectiontools');
    const root = document.documentElement;
    const sizer = new ResizeObserver(() => {
      root.style.setProperty('--tools-h', `${tools?.offsetHeight ?? 0}px`);
    });
    if (tools) sizer.observe(tools);

    // Keep the picker label in step with what is on screen.
    const spy = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting);
        if (visible.length) setCurrent(visible[0].target.id);
      },
      { rootMargin: '-60px 0px -75% 0px' }
    );
    heads.forEach((h) => spy.observe(h));

    // In-page links (the skill tags on Start here) open a collapsed topic before jumping.
    const onLink = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
      if (!a) return;
      const target = document.getElementById(decodeURIComponent(a.hash.slice(1)));
      if (!target) return;
      e.preventDefault();
      const body = target.closest<HTMLElement>('.topicbody');
      if (body?.hidden) {
        body.hidden = false;
        document.querySelector(`[aria-controls="${body.id}"]`)?.setAttribute('aria-expanded', 'true');
      }
      history.replaceState(null, '', a.hash);
      requestAnimationFrame(() => target.scrollIntoView({ block: 'start', behavior: 'smooth' }));
    };
    book.addEventListener('click', onLink);

    return () => {
      spy.disconnect();
      sizer.disconnect();
      root.style.removeProperty('--tools-h');
      book.removeEventListener('click', onLink);
    };
  }, []);

  /* Escape closes the sheet, the way it already closes search, and the
     page behind it stops scrolling under the finger while it is open. */
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open]);

  const jump = useCallback((id: string) => {
    const head = document.getElementById(id);
    if (!head) return;
    const body = document.getElementById(`${id}-body`);
    if (body?.hidden) {
      body.hidden = false;
      head.setAttribute('aria-expanded', 'true');
    }
    setOpen(false);
    setCurrent(id);
    requestAnimationFrame(() => head.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  }, []);

  const setAll = useCallback((expand: boolean) => {
    document.querySelectorAll<HTMLElement>('.book > h3.topichead').forEach((head) => {
      const body = document.getElementById(`${head.id}-body`);
      if (!body) return;
      body.hidden = !expand;
      head.setAttribute('aria-expanded', String(expand));
    });
    setOpen(false);
  }, []);

  if (topics.length < 2) return null;

  const total = topics.reduce((n, t) => n + t.count, 0);
  const label = topics.find((t) => t.id === current)?.title ?? 'Topics';

  return (
    <>
      <div className="topicbar">
        <button type="button" className="topicpick" onClick={() => setOpen(true)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M4 6h16M4 12h16M4 18h10" />
          </svg>
          <span className="lbl">{label}</span>
          <span className="of">{topics.length} topics</span>
        </button>
      </div>

      {open && (
        <>
          <div className="topicback" onClick={() => setOpen(false)} />
          <nav className="topicsheet" aria-label="Topics in this section">
            <header>
              <div>
                <b>Jump to a topic</b>
                <span>{total} questions in {topics.length} topics</span>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close">Close</button>
            </header>

            <ol>
              {topics.map((t, i) => (
                <li key={t.id}>
                  <button
                    type="button"
                    className={t.id === current ? 'on' : undefined}
                    onClick={() => jump(t.id)}
                  >
                    <span className="n">{String(i + 1).padStart(2, '0')}</span>
                    <span className="t">{t.title}</span>
                    <span className="c">{t.count}</span>
                  </button>
                </li>
              ))}
            </ol>

            <footer>
              <button type="button" onClick={() => setAll(true)}>Expand all</button>
              <button type="button" onClick={() => setAll(false)}>Collapse all</button>
            </footer>
          </nav>
        </>
      )}
    </>
  );
}
