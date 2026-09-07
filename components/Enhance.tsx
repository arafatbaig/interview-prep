'use client';

import { useEffect } from 'react';

const LANG_HINTS: [RegExp, string][] = [
  [/^\s*(SELECT|UPDATE|INSERT|CREATE TABLE|EXPLAIN)/im, 'sql'],
  [/\b(db\.\w+\.(find|aggregate|updateOne|insertOne)|\$match|\$group|\$lookup)/, 'mongo'],
  [/^\s*(FROM|RUN|COPY|WORKDIR|CMD|ENTRYPOINT)\s/m, 'dockerfile'],
  [/^\s*(git|npm|npx|docker|curl|cd)\s/m, 'shell'],
  [/\binterface\s+\w+|:\s*(string|number|boolean)\b|<T\b|as const/, 'ts'],
  [/<\/?[A-Za-z][\w-]*[\s/>]/, 'jsx'],
  [/\{[^}]*:[^}]*;[^}]*\}/, 'css'],
];

function detectLang(code: string): string {
  for (const [re, name] of LANG_HINTS) if (re.test(code)) return name;
  return 'js';
}

/**
 * The book content is injected as raw HTML, so it arrives without the
 * affordances a reader expects: no way to copy a snippet, no numbering
 * on questions, no progress through a long page. This adds them after
 * render rather than baking them into every content file.
 */
export default function Enhance() {
  useEffect(() => {
    const root = document.querySelector('.book');
    if (!root) return;
    const cleanups: (() => void)[] = [];

    /* ---------- code blocks: language chip + copy ---------- */
    root.querySelectorAll<HTMLPreElement>('pre').forEach((pre) => {
      if (pre.parentElement?.classList.contains('codewrap')) return;

      const code = pre.textContent ?? '';
      const wrap = document.createElement('div');
      wrap.className = 'codewrap';

      const bar = document.createElement('div');
      bar.className = 'codebar';

      const lang = document.createElement('span');
      lang.className = 'codelang';
      lang.textContent = detectLang(code);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'codecopy';
      btn.setAttribute('aria-label', 'Copy code');
      btn.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
        'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<rect x="9" y="9" width="12" height="12" rx="2"/>' +
        '<path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg><span>Copy</span>';

      const onCopy = async () => {
        try {
          await navigator.clipboard.writeText(code);
          btn.classList.add('done');
          btn.querySelector('span')!.textContent = 'Copied';
          setTimeout(() => {
            btn.classList.remove('done');
            btn.querySelector('span')!.textContent = 'Copy';
          }, 1600);
        } catch {
          btn.querySelector('span')!.textContent = 'Press ⌘C';
        }
      };
      btn.addEventListener('click', onCopy);
      cleanups.push(() => btn.removeEventListener('click', onCopy));

      bar.append(lang, btn);
      pre.replaceWith(wrap);
      wrap.append(bar, pre);
    });

    /* ---------- reading progress ---------- */
    const bar = document.createElement('div');
    bar.className = 'readbar';
    const fill = document.createElement('div');
    bar.append(fill);
    document.body.append(bar);

    const onScroll = () => {
      const h = document.documentElement;
      const max = h.scrollHeight - h.clientHeight;
      fill.style.width = max > 0 ? `${Math.min(100, (h.scrollTop / max) * 100)}%` : '0%';
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    cleanups.push(() => {
      window.removeEventListener('scroll', onScroll);
      bar.remove();
    });

    return () => cleanups.forEach((fn) => fn());
  }, []);

  return null;
}
