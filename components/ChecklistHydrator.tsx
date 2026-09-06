'use client';

import { useEffect } from 'react';

/**
 * The book content is injected as raw HTML, so its checkbox lists arrive inert.
 * This wires every `.checklist` checkbox in the current section to localStorage,
 * keyed by section id + position, and lets the whole row be clicked.
 */
export default function ChecklistHydrator({ sectionId }: { sectionId: string }) {
  useEffect(() => {
    const storageKey = `prep-checklist:${sectionId}`;

    let saved: Record<string, boolean> = {};
    try {
      saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
    } catch {}

    const persist = () => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(saved));
      } catch {}
    };

    const items = Array.from(
      document.querySelectorAll<HTMLLIElement>('.book .checklist li')
    );

    const cleanups: (() => void)[] = [];

    items.forEach((li, i) => {
      const box = li.querySelector<HTMLInputElement>('input[type="checkbox"]');
      if (!box) return;

      const key = String(i);
      const apply = (on: boolean) => {
        box.checked = on;
        li.classList.toggle('done', on);
      };
      apply(!!saved[key]);

      const onChange = () => {
        if (box.checked) saved[key] = true;
        else delete saved[key];
        li.classList.toggle('done', box.checked);
        persist();
      };
      box.addEventListener('change', onChange);
      cleanups.push(() => box.removeEventListener('change', onChange));

      // Clicking the label text toggles too — much easier on a phone.
      const text = li.querySelector<HTMLElement>('span');
      if (text) {
        text.style.cursor = 'pointer';
        const onClick = () => {
          box.checked = !box.checked;
          onChange();
        };
        text.addEventListener('click', onClick);
        cleanups.push(() => text.removeEventListener('click', onClick));
      }
    });

    return () => cleanups.forEach((fn) => fn());
  }, [sectionId]);

  return null;
}
