'use client';

import { useEffect, useState } from 'react';

type Head = { id: string; text: string; depth: number };

function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

/**
 * Builds a right-hand "on this page" list from the rendered book content.
 *
 * The two books are structured differently: the interview book uses <h3>/<h4>
 * sub-headings, while the DSA book lists worked problems as <details><summary>.
 * Both are collected so every section gets a usable rail.
 */
export default function OnThisPage() {
  const [heads, setHeads] = useState<Head[]>([]);
  const [active, setActive] = useState('');

  useEffect(() => {
    const nodes = Array.from(
      document.querySelectorAll<HTMLElement>('.book h3, .book h4, .book .qa > .q, .book details > summary')
    );
    const seen = new Set<string>();

    const list: Head[] = nodes.map((node, i) => {
      // Strip the difficulty pill ("easy"/"medium") from problem titles.
      const clone = node.cloneNode(true) as HTMLElement;
      clone.querySelectorAll('.tag').forEach((t) => t.remove());
      const text = (clone.textContent || `Item ${i + 1}`).trim().replace(/\s+/g, ' ');

      let id = slugify(text) || `h-${i}`;
      while (seen.has(id)) id = `${id}-${i}`;
      seen.add(id);
      node.id = id;

      const tag = node.tagName.toLowerCase();
      return { id, text, depth: tag === 'h3' ? 0 : 1 };
    });

    setHeads(list);
    if (list.length === 0) return;

    // Clicking a problem should also open its <details>.
    const onClick = (e: Event) => {
      const a = (e.target as HTMLElement).closest('a[data-otp]');
      if (!a) return;
      const id = a.getAttribute('href')!.slice(1);
      const el = document.getElementById(id);
      const details = el?.closest('details');
      if (details && !details.open) details.open = true;
    };
    document.addEventListener('click', onClick);

    const onScroll = () => {
      let current = list[0].id;
      for (const h of list) {
        const el = document.getElementById(h.id);
        if (el && el.getBoundingClientRect().top < 140) current = h.id;
      }
      setActive(current);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    return () => {
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('click', onClick);
    };
  }, []);

  if (heads.length < 3) return null;

  return (
    <aside className="onthispage" aria-label="On this page">
      <p className="otptitle">On this page</p>
      <ol>
        {heads.map((h) => (
          <li key={h.id}>
            <a
              href={`#${h.id}`}
              data-otp=""
              className={`${active === h.id ? 'on' : ''}${h.depth ? ' sub' : ''}`.trim() || undefined}
            >
              {h.text}
            </a>
          </li>
        ))}
      </ol>
    </aside>
  );
}
