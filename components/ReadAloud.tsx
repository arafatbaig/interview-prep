'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Reads answers out loud.
 *
 * Uses the browser's own speech synthesis rather than audio files: 551
 * answers would be hours of MP3s to generate, host and download, and the
 * text changes every time a section is rewritten. This speaks whatever is
 * on the page, works offline once the voice is installed, and costs
 * nothing to ship.
 *
 * Code blocks are skipped — listening to punctuation read aloud is
 * useless — and long answers are split into sentences, because Android
 * silently truncates a single long utterance.
 */

type Block = { el: HTMLElement; title: string; text: string };

const RATES = [0.8, 1, 1.15, 1.3, 1.5];

function collectBlocks(): Block[] {
  const root = document.querySelector('.book');
  if (!root) return [];

  return [...root.querySelectorAll<HTMLElement>('.qa')].map((el) => {
    const q = el.querySelector('.q');
    const parts: string[] = [];

    el.querySelectorAll<HTMLElement>('p, li').forEach((node) => {
      if (node.closest('pre')) return;                 // never read code
      if (node.classList.contains('qlinks')) return;   // nor the link row
      const t = node.textContent?.replace(/\s+/g, ' ').trim();
      if (t) parts.push(t);
    });

    return {
      el,
      title: q?.textContent?.replace(/\s+/g, ' ').trim() || 'Answer',
      text: parts.join(' '),
    };
  });
}

/** Android cuts off long utterances, so speak sentence by sentence. */
function toChunks(text: string): string[] {
  const out: string[] = [];
  let buf = '';
  for (const piece of text.split(/(?<=[.!?:])\s+/)) {
    if ((buf + ' ' + piece).length > 220) {
      if (buf) out.push(buf.trim());
      buf = piece;
    } else {
      buf += ' ' + piece;
    }
  }
  if (buf.trim()) out.push(buf.trim());
  return out;
}

export default function ReadAloud() {
  const [supported, setSupported] = useState(false);
  const [index, setIndex] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [rate, setRate] = useState(1);
  const blocks = useRef<Block[]>([]);
  const voice = useRef<SpeechSynthesisVoice | null>(null);
  const stopping = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    setSupported(true);

    try {
      const saved = Number(localStorage.getItem('speech-rate'));
      if (RATES.includes(saved)) setRate(saved);
    } catch {}

    const pickVoice = () => {
      const all = speechSynthesis.getVoices();
      voice.current =
        all.find((v) => v.lang === 'en-IN') ||
        all.find((v) => v.lang === 'en-GB') ||
        all.find((v) => v.lang.startsWith('en')) ||
        all[0] ||
        null;
    };
    pickVoice();
    speechSynthesis.addEventListener('voiceschanged', pickVoice);
    return () => {
      speechSynthesis.removeEventListener('voiceschanged', pickVoice);
      speechSynthesis.cancel();
    };
  }, []);

  /* A button on every answer, added after the injected HTML renders.
     playRef keeps the handler pointing at the current play function. */
  useEffect(() => {
    if (!supported) return;
    blocks.current = collectBlocks();
    const cleanups: (() => void)[] = [];

    blocks.current.forEach((block, i) => {
      if (block.el.querySelector(':scope > .playbtn')) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'playbtn';
      btn.innerHTML =
        '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>' +
        '<span>Listen</span>';
      btn.setAttribute('aria-label', `Listen to: ${block.title}`);
      const onClick = () => play(i);
      btn.addEventListener('click', onClick);
      cleanups.push(() => btn.removeEventListener('click', onClick));
      block.el.prepend(btn);
    });

    return () => cleanups.forEach((fn) => fn());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supported]);

  const speak = useCallback(
    (i: number, atRate: number) => {
      const block = blocks.current[i];
      if (!block) {
        setIndex(null);
        return;
      }

      stopping.current = true;
      speechSynthesis.cancel();
      stopping.current = false;

      setIndex(i);
      setPaused(false);
      block.el.scrollIntoView({ block: 'start', behavior: 'smooth' });
      document.querySelectorAll('.qa.speaking').forEach((el) => el.classList.remove('speaking'));
      block.el.classList.add('speaking');

      const chunks = toChunks(`${block.title}. ${block.text}`);
      chunks.forEach((chunk, c) => {
        const u = new SpeechSynthesisUtterance(chunk);
        if (voice.current) u.voice = voice.current;
        u.rate = atRate;
        u.pitch = 1;
        if (c === chunks.length - 1) {
          u.onend = () => {
            if (stopping.current) return;
            const next = i + 1;
            if (blocks.current[next]) speak(next, atRate);
            else {
              setIndex(null);
              block.el.classList.remove('speaking');
            }
          };
        }
        speechSynthesis.speak(u);
      });
    },
    []
  );

  // Keep the latest rate available to the DOM buttons without re-binding them.
  const rateRef = useRef(rate);
  useEffect(() => {
    rateRef.current = rate;
  }, [rate]);

  const play = useCallback((i: number) => speak(i, rateRef.current), [speak]);

  const stop = useCallback(() => {
    stopping.current = true;
    speechSynthesis.cancel();
    stopping.current = false;
    document.querySelectorAll('.qa.speaking').forEach((el) => el.classList.remove('speaking'));
    setIndex(null);
    setPaused(false);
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
    try {
      localStorage.setItem('speech-rate', String(next));
    } catch {}
    if (index !== null) speak(index, next); // restart this answer at the new speed
  }, [rate, index, speak]);

  if (!supported || index === null) return null;
  const block = blocks.current[index];

  return (
    <div className="player" role="region" aria-label="Now reading">
      <div className="pinfo">
        <span className="plabel">Reading {index + 1} of {blocks.current.length}</span>
        <span className="ptitle">{block?.title}</span>
      </div>

      <div className="pbtns">
        <button type="button" onClick={() => play(Math.max(0, index - 1))} aria-label="Previous answer">⏮</button>
        <button type="button" onClick={togglePause} aria-label={paused ? 'Resume' : 'Pause'}>
          {paused ? '▶' : '❚❚'}
        </button>
        <button type="button" onClick={() => play(index + 1)} aria-label="Next answer">⏭</button>
        <button type="button" className="prate" onClick={changeRate} aria-label="Change speed">{rate}×</button>
        <button type="button" className="pstop" onClick={stop} aria-label="Stop">✕</button>
      </div>
    </div>
  );
}
