'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Reads answers out loud with the browser's speech synthesis.
 *
 * Playback is deliberately conservative, because the engines differ in
 * ways that each look like "the audio is broken":
 *
 *  - ONE utterance is in flight at a time, chained through onend. A long
 *    queue is what gets lost when the page is backgrounded or the engine
 *    is interrupted.
 *  - Chunks are short (~120 chars, roughly 6-8 seconds), which keeps
 *    every utterance well under desktop Chrome's ~15s cut-off, so the
 *    pause/resume keep-alive is not needed. That matters because
 *    pause()/resume() is unreliable on Android — the previous version
 *    nudged every 9 seconds and could silence playback mid-answer.
 *  - cancel() is only called when something is actually speaking, and
 *    the next utterance waits a tick afterwards; cancel-then-speak in
 *    the same tick can leave the engine stuck with nothing playing.
 *  - A run counter means a cancelled answer's callbacks cannot advance
 *    the queue behind a newer one.
 *
 * When it still fails, the player says why and names the voice it tried,
 * so a broken device can be diagnosed instead of guessed at.
 */

type Block = { el: HTMLElement; title: string; text: string };

const RATES = [0.8, 1, 1.15, 1.3, 1.5];
const CHUNK = 120;

function readableText(el: HTMLElement): string {
  const parts: string[] = [];

  // Rows are read as "cell, cell." — two answers here are nothing but a
  // table (Redis data types, HTTP status codes), so skipping tables left
  // them with no audio at all.
  el.querySelectorAll<HTMLElement>('p, li, tr').forEach((node) => {
    if (node.closest('pre') || node.classList.contains('qlinks')) return;
    if (node.classList.contains('q') || node.classList.contains('lab')) return;

    if (node.tagName === 'TR') {
      const cells = [...node.querySelectorAll('th, td')]
        .map((c) => c.textContent?.replace(/\s+/g, ' ').trim())
        .filter(Boolean);
      if (cells.length) parts.push(cells.join(', ') + '.');
      return;
    }

    const t = node.textContent?.replace(/\s+/g, ' ').trim();
    if (t) parts.push(t);
  });

  return parts.join(' ');
}

/** The heading a block sits under, used as its label in the player. */
function nearestHeading(el: HTMLElement): string {
  let node: Element | null = el;
  while (node && !node.classList?.contains('book')) {
    if (/^H[2-5]$/.test(node.tagName)) return node.textContent?.replace(/\s+/g, ' ').trim() ?? '';
    node = node.previousElementSibling ?? node.parentElement;
  }
  return 'This section';
}

/**
 * Every block worth hearing: answers, and the "say this out loud" scripts
 * that carry the introduction and both project sections.
 *
 * The introduction has no question blocks at all — it is prose and
 * scripts — so with answers alone it had no audio, and it is the one
 * section that exists to be spoken.
 */
function collectBlocks(): Block[] {
  const root = document.querySelector('.book');
  if (!root) return [];

  const nodes = [...root.querySelectorAll<HTMLElement>('.qa, .say')].filter(
    (el) => el.classList.contains('qa') || !el.closest('.qa')
  );

  return nodes
    .map((el) => {
      const isAnswer = el.classList.contains('qa');
      const label = el.querySelector('.lab')?.textContent?.trim();
      return {
        el,
        title: isAnswer
          ? el.querySelector('.q')?.textContent?.replace(/\s+/g, ' ').trim() || 'Answer'
          : `${nearestHeading(el)}${label ? ' — ' + label : ''}`,
        text: readableText(el),
      };
    })
    .filter((b) => b.text.length > 0);
}

/** Split into short utterances: sentences first, then clauses if needed. */
function toChunks(text: string): string[] {
  const out: string[] = [];
  for (const sentence of text.split(/(?<=[.!?:;])\s+/)) {
    if (sentence.length <= CHUNK) {
      if (sentence.trim()) out.push(sentence.trim());
      continue;
    }
    let buf = '';
    for (const piece of sentence.split(/(?<=,)\s+|\s+(?=—|--)/)) {
      if (buf && (buf + ' ' + piece).length > CHUNK) {
        out.push(buf.trim());
        buf = piece;
      } else {
        buf += ' ' + piece;
      }
    }
    if (buf.trim()) out.push(buf.trim());
  }
  return out.filter(Boolean);
}

export default function ReadAloud() {
  const [supported, setSupported] = useState(false);
  const [index, setIndex] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rate, setRate] = useState(1);
  const [autoNext, setAutoNext] = useState(false);

  const blocks = useRef<Block[]>([]);
  const voice = useRef<SpeechSynthesisVoice | null>(null);
  const run = useRef(0);
  const rateRef = useRef(rate);
  const autoRef = useRef(autoNext);
  const playRef = useRef<(i: number) => void>(() => {});

  useEffect(() => {
    rateRef.current = rate;
  }, [rate]);

  useEffect(() => {
    autoRef.current = autoNext;
  }, [autoNext]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    setSupported(true);
    try {
      const saved = Number(localStorage.getItem('speech-rate'));
      if (RATES.includes(saved)) setRate(saved);
      setAutoNext(localStorage.getItem('speech-auto') === '1');
    } catch {}

    const pickVoice = () => {
      const all = speechSynthesis.getVoices();
      if (!all.length) return;

      // A voice chosen on /audio-check wins: the automatic pick is only a
      // guess, and on a device with odd voice data it can be the wrong one.
      let saved: string | null = null;
      try {
        saved = localStorage.getItem('speech-voice');
      } catch {}

      voice.current =
        (saved && all.find((v) => v.name === saved)) ||
        all.find((v) => v.lang === 'en-IN') ||
        all.find((v) => v.lang === 'en-GB') ||
        all.find((v) => v.lang.startsWith('en')) ||
        null;
    };
    pickVoice();
    speechSynthesis.addEventListener('voiceschanged', pickVoice);

    /* Speech synthesis belongs to the browser, not to the page, so a
       closed tab or a window that goes away leaves it still talking.
       pagehide is the event that fires for both, and for navigations.
       visibilitychange is deliberately not used: a phone with the screen
       off should keep reading. */
    const silence = () => {
      run.current++;
      speechSynthesis.cancel();
    };
    window.addEventListener('pagehide', silence);
    window.addEventListener('beforeunload', silence);

    return () => {
      speechSynthesis.removeEventListener('voiceschanged', pickVoice);
      window.removeEventListener('pagehide', silence);
      window.removeEventListener('beforeunload', silence);
      silence();
    };
  }, []);

  /** Speak one chunk, then the next, then move to the next answer. */
  const speakFrom = useCallback((i: number, chunks: string[], c: number, ticket: number) => {
    if (ticket !== run.current) return;

    const chunk = chunks[c];
    if (chunk === undefined) {
      blocks.current[i]?.el.classList.remove('speaking');
      // Only run on into the next answer when asked to. Rolling on by
      // default reads as the page starting to speak by itself.
      const next = i + 1;
      if (autoRef.current && blocks.current[next]) playRef.current(next);
      else setIndex(null);
      return;
    }

    const u = new SpeechSynthesisUtterance(chunk);

    // Only ever set a voice and language we know the device has. This
    // used to fall back to 'en-IN' whenever no voice had loaded yet —
    // which is the normal state on a slow voice list, and permanent in
    // browsers that refuse to enumerate voices. A phone with no Indian
    // English data then answers "language-unavailable", or says nothing
    // at all. With neither set, the engine uses its own default voice.
    if (voice.current) {
      u.voice = voice.current;
      u.lang = voice.current.lang;
    }
    u.rate = rateRef.current;

    let started = false;
    u.onstart = () => {
      started = true;
    };
    u.onend = () => speakFrom(i, chunks, c + 1, ticket);
    u.onerror = (e) => {
      if (ticket !== run.current) return;
      if (e.error === 'interrupted' || e.error === 'canceled') return;
      const names = speechSynthesis.getVoices().length;
      setError(
        e.error === 'not-allowed'
          ? 'The browser blocked audio — tap Listen again.'
          : `Speech failed: ${e.error} · ${names} voices · ${voice.current?.name ?? 'system default'}`
      );
    };

    speechSynthesis.speak(u);

    // Only the first chunk needs watching: if it never starts, nothing will.
    if (c === 0) {
      setTimeout(() => {
        if (ticket !== run.current || started) return;
        if (speechSynthesis.speaking || speechSynthesis.pending) return;
        const all = speechSynthesis.getVoices();
        setError(
          all.length === 0
            ? 'No text-to-speech voice found. Install Google Text-to-Speech, or enable it in Settings → Accessibility.'
            : `Speech would not start on this browser (${all.length} voices available). Try Chrome — Brave blocks it on some devices.`
        );
      }, 2000);
    }
  }, []);

  const play = useCallback(
    (i: number) => {
      const block = blocks.current[i];
      if (!block) {
        setIndex(null);
        return;
      }

      const ticket = ++run.current;
      setIndex(i);
      setPaused(false);
      setError(null);

      document.querySelectorAll('.qa.speaking').forEach((el) => el.classList.remove('speaking'));
      block.el.classList.add('speaking');
      block.el.scrollIntoView({ block: 'start', behavior: 'smooth' });

      const chunks = toChunks(`${block.title}. ${block.text}`);
      if (!chunks.length) return;

      // cancel-then-speak in the same tick can wedge the engine, so the
      // cancel only happens when it is needed, and the speak waits.
      if (speechSynthesis.speaking || speechSynthesis.pending) {
        speechSynthesis.cancel();
        setTimeout(() => speakFrom(i, chunks, 0, ticket), 150);
      } else {
        speakFrom(i, chunks, 0, ticket);
      }
    },
    [speakFrom]
  );

  useEffect(() => {
    playRef.current = play;
  }, [play]);

  /* A Listen button on every answer. */
  useEffect(() => {
    if (!supported) return;
    blocks.current = collectBlocks();
    const made: { btn: HTMLButtonElement; fn: () => void }[] = [];

    blocks.current.forEach((block, i) => {
      if (block.el.querySelector(':scope > .playbtn')) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'playbtn';
      btn.innerHTML =
        '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>' +
        '<span>Listen</span>';
      btn.setAttribute('aria-label', `Listen to: ${block.title}`);
      const fn = () => playRef.current(i);
      btn.addEventListener('click', fn);
      block.el.prepend(btn);
      made.push({ btn, fn });
    });

    return () => made.forEach(({ btn, fn }) => btn.removeEventListener('click', fn));
  }, [supported]);

  const stop = useCallback(() => {
    run.current++;
    speechSynthesis.cancel();
    document.querySelectorAll('.qa.speaking').forEach((el) => el.classList.remove('speaking'));
    setIndex(null);
    setPaused(false);
    setError(null);
  }, []);

  const togglePause = useCallback(() => {
    if (speechSynthesis.paused) {
      speechSynthesis.resume();
      setPaused(false);
    } else {
      speechSynthesis.pause();
      setPaused(true);
    }
  }, []);

  const changeRate = useCallback(() => {
    const next = RATES[(RATES.indexOf(rate) + 1) % RATES.length];
    setRate(next);
    rateRef.current = next;
    try {
      localStorage.setItem('speech-rate', String(next));
    } catch {}
    if (index !== null) play(index); // restart this answer at the new speed
  }, [rate, index, play]);

  if (!supported || index === null) return null;
  const block = blocks.current[index];

  return (
    <div className={`player${error ? ' bad' : ''}`} role="region" aria-label="Now reading">
      <div className="pinfo">
        <span className="plabel">
          {error ? 'Audio problem' : `Reading ${index + 1} of ${blocks.current.length}`}
        </span>
        <span className="ptitle">{error ?? block?.title}</span>
      </div>

      <div className="pbtns">
        <button type="button" onClick={() => play(Math.max(0, index - 1))} aria-label="Previous answer">⏮</button>
        <button type="button" onClick={togglePause} aria-label={paused ? 'Resume' : 'Pause'}>
          {paused ? '▶' : '❚❚'}
        </button>
        <button type="button" onClick={() => play(index + 1)} aria-label="Next answer">⏭</button>
        <button
          type="button"
          className={`pauto${autoNext ? ' on' : ''}`}
          aria-pressed={autoNext}
          aria-label={autoNext ? 'Stop after this answer' : 'Keep reading the next answers'}
          title={autoNext ? 'Playing straight through' : 'Stops after this answer'}
          onClick={() => {
            const next = !autoNext;
            setAutoNext(next);
            autoRef.current = next;
            try {
              localStorage.setItem('speech-auto', next ? '1' : '0');
            } catch {}
          }}
        >
          ⟳
        </button>
        <button type="button" className="prate" onClick={changeRate} aria-label="Change speed">{rate}×</button>
        <button type="button" className="pstop" onClick={stop} aria-label="Stop">✕</button>
      </div>
    </div>
  );
}
