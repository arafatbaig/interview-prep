'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Reads answers out loud with the browser's speech synthesis.
 *
 * Audio files were the alternative: 551 answers is hours of MP3s to
 * generate, host and re-generate every time a section is rewritten.
 * This speaks what is on the page, works offline once a voice is
 * installed, and costs nothing to ship.
 *
 * Three engine quirks are handled here, and each one alone is enough to
 * make playback look broken:
 *
 *  1. cancel() fires the pending utterance's onend *asynchronously*.
 *     A naive guard flag is already cleared by then, so the dead
 *     utterance advances the queue and fights the new one. Every run
 *     carries a generation number instead, and a stale run is ignored.
 *  2. Chrome stops speaking after roughly 15 seconds unless it is
 *     nudged, so a timer pauses and resumes while speech is active.
 *  3. getVoices() is often empty on the first call, and assigning an
 *     empty voice silences some engines — so a voice is only set when
 *     one actually exists.
 */

type Block = { el: HTMLElement; title: string; text: string };

const RATES = [0.8, 1, 1.15, 1.3, 1.5];
const CHUNK = 200;

function collectBlocks(): Block[] {
  const root = document.querySelector('.book');
  if (!root) return [];

  return [...root.querySelectorAll<HTMLElement>('.qa')].map((el) => {
    const parts: string[] = [];
    el.querySelectorAll<HTMLElement>('p, li').forEach((node) => {
      if (node.closest('pre') || node.classList.contains('qlinks')) return;
      if (node.classList.contains('q')) return;
      const t = node.textContent?.replace(/\s+/g, ' ').trim();
      if (t) parts.push(t);
    });
    return {
      el,
      title: el.querySelector('.q')?.textContent?.replace(/\s+/g, ' ').trim() || 'Answer',
      text: parts.join(' '),
    };
  });
}

/** Android truncates long utterances, so speak sentence by sentence. */
function toChunks(text: string): string[] {
  const out: string[] = [];
  let buf = '';
  for (const piece of text.split(/(?<=[.!?:;])\s+/)) {
    if (buf && (buf + ' ' + piece).length > CHUNK) {
      out.push(buf.trim());
      buf = piece;
    } else {
      buf += ' ' + piece;
    }
  }
  if (buf.trim()) out.push(buf.trim());
  return out.filter(Boolean);
}

export default function ReadAloud() {
  const [supported, setSupported] = useState(false);
  const [index, setIndex] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rate, setRate] = useState(1);

  const blocks = useRef<Block[]>([]);
  const voice = useRef<SpeechSynthesisVoice | null>(null);
  const generation = useRef(0);
  const keepAlive = useRef<ReturnType<typeof setInterval> | null>(null);
  const rateRef = useRef(rate);
  const playRef = useRef<(i: number) => void>(() => {});

  useEffect(() => {
    rateRef.current = rate;
  }, [rate]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    setSupported(true);
    try {
      const saved = Number(localStorage.getItem('speech-rate'));
      if (RATES.includes(saved)) setRate(saved);
    } catch {}

    const pickVoice = () => {
      const all = speechSynthesis.getVoices();
      if (!all.length) return;                       // keep the system default
      voice.current =
        all.find((v) => v.lang === 'en-IN') ||
        all.find((v) => v.lang === 'en-GB') ||
        all.find((v) => v.lang.startsWith('en')) ||
        null;
    };
    pickVoice();
    speechSynthesis.addEventListener('voiceschanged', pickVoice);

    return () => {
      speechSynthesis.removeEventListener('voiceschanged', pickVoice);
      speechSynthesis.cancel();
      if (keepAlive.current) clearInterval(keepAlive.current);
    };
  }, []);

  const stopKeepAlive = useCallback(() => {
    if (keepAlive.current) {
      clearInterval(keepAlive.current);
      keepAlive.current = null;
    }
  }, []);

  const startKeepAlive = useCallback(() => {
    stopKeepAlive();
    // Chrome gives up after ~15s of continuous speech unless nudged.
    keepAlive.current = setInterval(() => {
      if (speechSynthesis.speaking && !speechSynthesis.paused) {
        speechSynthesis.pause();
        speechSynthesis.resume();
      }
    }, 9000);
  }, [stopKeepAlive]);

  const speak = useCallback(
    (i: number, atRate: number) => {
      const block = blocks.current[i];
      if (!block) {
        setIndex(null);
        stopKeepAlive();
        return;
      }

      // Anything already queued belongs to an older run and must not
      // advance the queue when cancel() fires its onend later.
      const run = ++generation.current;
      speechSynthesis.cancel();

      setIndex(i);
      setPaused(false);
      setError(null);

      document.querySelectorAll('.qa.speaking').forEach((el) => el.classList.remove('speaking'));
      block.el.classList.add('speaking');
      block.el.scrollIntoView({ block: 'start', behavior: 'smooth' });

      const chunks = toChunks(`${block.title}. ${block.text}`);
      if (!chunks.length) return;

      chunks.forEach((chunk, c) => {
        const u = new SpeechSynthesisUtterance(chunk);
        if (voice.current) u.voice = voice.current;   // only when one exists
        u.lang = voice.current?.lang || 'en-IN';
        u.rate = atRate;

        u.onerror = (e) => {
          if (run !== generation.current) return;
          if (e.error === 'interrupted' || e.error === 'canceled') return;
          setError(
            e.error === 'not-allowed'
              ? 'Your browser blocked audio. Tap Listen again.'
              : `Speech failed (${e.error}). Check your phone's text-to-speech voice.`
          );
          stopKeepAlive();
        };

        if (c === chunks.length - 1) {
          u.onend = () => {
            if (run !== generation.current) return;   // a newer run owns playback
            block.el.classList.remove('speaking');
            if (blocks.current[i + 1]) speak(i + 1, rateRef.current);
            else {
              setIndex(null);
              stopKeepAlive();
            }
          };
        }
        speechSynthesis.speak(u);
      });

      startKeepAlive();

      // If the engine accepts the utterances but never actually starts —
      // no voice data installed, TTS disabled in system settings — the
      // page would just sit there looking broken. Say so instead.
      setTimeout(() => {
        if (run !== generation.current) return;
        if (!speechSynthesis.speaking && !speechSynthesis.pending && !speechSynthesis.paused) {
          setError(
            speechSynthesis.getVoices().length === 0
              ? 'No text-to-speech voice on this device. Install or enable Google Text-to-Speech in Settings.'
              : 'Your browser would not start speech. Try Chrome, or check text-to-speech in Settings.'
          );
          stopKeepAlive();
        }
      }, 1500);
    },
    [startKeepAlive, stopKeepAlive]
  );

  const play = useCallback((i: number) => speak(i, rateRef.current), [speak]);
  useEffect(() => {
    playRef.current = play;
  }, [play]);

  /* A Listen button on every answer. The handler goes through playRef so
     the buttons never need re-binding when play changes. */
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
    generation.current++;              // orphan every queued utterance
    speechSynthesis.cancel();
    stopKeepAlive();
    document.querySelectorAll('.qa.speaking').forEach((el) => el.classList.remove('speaking'));
    setIndex(null);
    setPaused(false);
    setError(null);
  }, [stopKeepAlive]);

  const togglePause = useCallback(() => {
    if (speechSynthesis.paused) {
      speechSynthesis.resume();
      setPaused(false);
      startKeepAlive();
    } else {
      speechSynthesis.pause();
      setPaused(true);
      stopKeepAlive();
    }
  }, [startKeepAlive, stopKeepAlive]);

  const changeRate = useCallback(() => {
    const next = RATES[(RATES.indexOf(rate) + 1) % RATES.length];
    setRate(next);
    rateRef.current = next;
    try {
      localStorage.setItem('speech-rate', String(next));
    } catch {}
    if (index !== null) speak(index, next);
  }, [rate, index, speak]);

  if (!supported || index === null) return null;
  const block = blocks.current[index];

  return (
    <div className="player" role="region" aria-label="Now reading">
      <div className="pinfo">
        <span className="plabel">
          {error ? 'Problem' : `Reading ${index + 1} of ${blocks.current.length}`}
        </span>
        <span className="ptitle">{error ?? block?.title}</span>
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
