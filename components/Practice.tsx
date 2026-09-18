'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Practice mode: recall instead of recognition.
 *
 * Reading an answer and thinking "yes, I know that" is the trap — you
 * find out in the room that you could not actually produce it. Here the
 * answer is hidden, you say it out loud, then reveal and mark yourself.
 * What you miss becomes a weak list you can drill on its own.
 *
 * Marks live in localStorage per section, keyed by the question text, so
 * they survive a rewrite of the answer and a new deploy.
 */

type Mark = 'known' | 'weak';
type Marks = Record<string, Mark>;

const keyOf = (q: string) => {
  let h = 0;
  const s = q.replace(/\s+/g, ' ').trim().toLowerCase();
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return `q${h}`;
};

export default function Practice({ id }: { id: string }) {
  const store = `practice:${id}`;
  const [on, setOn] = useState(false);
  const [weakOnly, setWeakOnly] = useState(false);
  const [marks, setMarks] = useState<Marks>({});
  const [count, setCount] = useState(0);
  const marksRef = useRef<Marks>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(store);
      if (raw) {
        const parsed = JSON.parse(raw) as Marks;
        setMarks(parsed);
        marksRef.current = parsed;
      }
    } catch {}
    setCount(document.querySelectorAll('.book .qa').length);
  }, [store]);

  const save = useCallback(
    (next: Marks) => {
      marksRef.current = next;
      setMarks(next);
      try {
        localStorage.setItem(store, JSON.stringify(next));
      } catch {}
    },
    [store]
  );

  /* Build the per-question controls once, then just toggle a class. */
  useEffect(() => {
    const book = document.querySelector<HTMLElement>('.book');
    if (!book) return;
    const cleanups: (() => void)[] = [];

    book.querySelectorAll<HTMLElement>('.qa').forEach((qa) => {
      if (qa.querySelector(':scope > .pracbar')) return;
      const q = qa.querySelector('.q')?.textContent || '';
      const key = keyOf(q);
      qa.dataset.qkey = key;

      const bar = document.createElement('div');
      bar.className = 'pracbar';

      const reveal = document.createElement('button');
      reveal.type = 'button';
      reveal.className = 'pracreveal';
      reveal.textContent = 'Show answer';

      const knew = document.createElement('button');
      knew.type = 'button';
      knew.className = 'pracknew';
      knew.textContent = '✓ I knew it';

      const miss = document.createElement('button');
      miss.type = 'button';
      miss.className = 'pracweak';
      miss.textContent = '✗ Revise this';

      const onReveal = () => qa.classList.add('revealed');
      const mark = (m: Mark) => {
        save({ ...marksRef.current, [key]: m });
        qa.dataset.mark = m;
        qa.classList.remove('revealed');
        const next = qa.nextElementSibling?.classList.contains('qa')
          ? (qa.nextElementSibling as HTMLElement)
          : null;
        (next ?? qa).scrollIntoView({ block: 'start', behavior: 'smooth' });
      };
      const onKnew = () => mark('known');
      const onMiss = () => mark('weak');

      reveal.addEventListener('click', onReveal);
      knew.addEventListener('click', onKnew);
      miss.addEventListener('click', onMiss);
      cleanups.push(() => {
        reveal.removeEventListener('click', onReveal);
        knew.removeEventListener('click', onKnew);
        miss.removeEventListener('click', onMiss);
      });

      bar.append(reveal, knew, miss);
      qa.append(bar);
    });

    return () => cleanups.forEach((fn) => fn());
  }, [save]);

  /* Reflect stored marks on the page. */
  useEffect(() => {
    document.querySelectorAll<HTMLElement>('.book .qa').forEach((qa) => {
      const m = qa.dataset.qkey ? marks[qa.dataset.qkey] : undefined;
      if (m) qa.dataset.mark = m;
      else delete qa.dataset.mark;
    });
  }, [marks]);

  useEffect(() => {
    const book = document.querySelector('.book');
    if (!book) return;
    book.classList.toggle('practice', on);
    document.querySelector('.sectiontools')?.classList.toggle('practising', on);
    book.classList.toggle('weakonly', on && weakOnly);
    if (on) {
      // Practising through collapsed topics would hide half the questions.
      document.querySelectorAll<HTMLElement>('.book > h3.topichead').forEach((h) => {
        const body = document.getElementById(`${h.id}-body`);
        if (body) body.hidden = false;
        h.setAttribute('aria-expanded', 'true');
      });
      document.querySelectorAll('.qa.revealed').forEach((el) => el.classList.remove('revealed'));
    }
  }, [on, weakOnly]);

  const known = Object.values(marks).filter((m) => m === 'known').length;
  const weak = Object.values(marks).filter((m) => m === 'weak').length;

  return (
    <div className={`pracbarwrap${on ? ' on' : ''}`}>
      <button type="button" className="pracstart" onClick={() => setOn(!on)}>
        {on ? '✕ Exit practice' : '◎ Practice mode'}
      </button>

      {on && (
        <>
          <span className="pracstats">
            <b>{known}</b> known · <b>{weak}</b> to revise · {Math.max(0, count - known - weak)} left
          </span>
          <button
            type="button"
            className={`pracfilter${weakOnly ? ' on' : ''}`}
            onClick={() => setWeakOnly(!weakOnly)}
            disabled={weak === 0}
          >
            {weakOnly ? 'Show all' : `Weak only (${weak})`}
          </button>
          <button
            type="button"
            className="pracreset"
            onClick={() => {
              if (confirm('Clear your marks for this section?')) save({});
            }}
          >
            Reset
          </button>
        </>
      )}
    </div>
  );
}
