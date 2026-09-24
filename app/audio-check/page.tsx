'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

/**
 * A self-test and voice picker for read-aloud.
 *
 * Speech synthesis fails differently on every device — no voice data, a
 * browser that refuses to enumerate voices, a muted media stream — and
 * none of that is visible from the code. This page runs the same calls
 * the Listen button makes, prints exactly what happened, and lets a
 * working voice be chosen by ear and saved for the whole site.
 */
export default function AudioCheck() {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [log, setLog] = useState<string[]>([]);
  const [supported, setSupported] = useState<boolean | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);

  const say = useCallback((line: string) => {
    setLog((l) => [...l, line]);
  }, []);

  useEffect(() => {
    const ok = typeof window !== 'undefined' && 'speechSynthesis' in window;
    setSupported(ok);
    if (!ok) return;
    try {
      setChosen(localStorage.getItem('speech-voice'));
    } catch {}
    const read = () => setVoices(speechSynthesis.getVoices());
    read();
    speechSynthesis.addEventListener('voiceschanged', read);
    const retry = setTimeout(read, 1200); // Android often fills the list late
    return () => {
      speechSynthesis.removeEventListener('voiceschanged', read);
      clearTimeout(retry);
    };
  }, []);

  /** Speak one sentence and report every event it fires. */
  const speak = useCallback(
    (voice: SpeechSynthesisVoice | null, label: string) => {
      setLog([]);
      const all = speechSynthesis.getVoices();
      setVoices(all);
      say(`voices on this device: ${all.length}`);
      say(`trying: ${label}`);

      const u = new SpeechSynthesisUtterance(
        'Testing, one two three. If you can hear this, read aloud works here.'
      );
      if (voice) {
        u.voice = voice;
        u.lang = voice.lang;
      }
      u.onstart = () => say('✅ started speaking');
      u.onend = () => say('✅ finished');
      u.onerror = (e) => say(`❌ error: ${e.error}`);

      speechSynthesis.cancel();
      setTimeout(() => {
        speechSynthesis.speak(u);
        setTimeout(() => {
          say(
            `after 2s → speaking:${speechSynthesis.speaking} pending:${speechSynthesis.pending}`
          );
          if (!speechSynthesis.speaking && !speechSynthesis.pending) {
            say('⚠ nothing is playing — see the notes below');
          }
        }, 2000);
      }, 120);
    },
    [say]
  );

  const useVoice = useCallback((v: SpeechSynthesisVoice) => {
    try {
      localStorage.setItem('speech-voice', v.name);
    } catch {}
    setChosen(v.name);
  }, []);

  const english = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  const others = voices.filter((v) => !v.lang.toLowerCase().startsWith('en'));

  return (
    <article>
      <header className="secheader">
        <p className="crumb">
          <Link href="/">Home</Link>
          <span className="sep">/</span>
          <span>Audio check</span>
        </p>
        <h1>Does read-aloud work here?</h1>
        <p className="secmeta">
          <span>Test it, then pick a voice that actually speaks</span>
        </p>
      </header>

      <div className="book" style={{ paddingTop: 18 }}>
        {supported === false && (
          <div className="warnbox">
            <span className="lab">Not supported</span>
            <p>This browser has no speech synthesis at all. Open the site in Chrome.</p>
          </div>
        )}

        <div className="warnbox">
          <span className="lab">Check these first</span>
          <p>
            <b>Media volume up.</b> Text-to-speech plays on the media stream, not the ringer — a phone on
            vibrate stays silent however correct the code is.
          </p>
          <p>
            <b>Try Chrome.</b> Brave blocks voice enumeration on some devices as an anti-fingerprinting
            measure. If the list below is empty in Brave but full in Chrome, that is the whole answer.
          </p>
        </div>

        <p>
          <button type="button" className="pracstart" onClick={() => speak(null, 'the default voice')}>
            ▶ Test with the default voice
          </button>
        </p>

        {log.length > 0 && (
          <pre>
            <code>{log.join('\n')}</code>
          </pre>
        )}

        <h3>Pick a voice</h3>
        <p>
          Tap <b>Test</b> to hear one. When you find one that speaks, tap <b>Use this</b> — every Listen
          button on the site will use it from then on.
          {chosen && (
            <>
              {' '}
              Currently saved: <b>{chosen}</b>.
            </>
          )}
        </p>

        {voices.length === 0 ? (
          <div className="warnbox">
            <span className="lab">No voices found</span>
            <p>
              This device reports zero voices, which is why nothing speaks. Install{' '}
              <b>Google Text-to-Speech</b> from the Play Store, then open{' '}
              <b>Settings → Accessibility → Text-to-speech output</b>, set it as the engine and download an
              English voice. If you are in Brave, try Chrome first — it may simply be hidden from this
              browser.
            </p>
          </div>
        ) : (
          <ul className="voicelist">
            {[...english, ...others].map((v) => (
              <li key={`${v.name}-${v.lang}`}>
                <span className="vname">
                  {v.name} <code>{v.lang}</code>
                  {chosen === v.name ? ' ✓' : ''}
                </span>
                <span className="vbtns">
                  <button type="button" onClick={() => speak(v, `${v.name} (${v.lang})`)}>
                    Test
                  </button>
                  <button type="button" onClick={() => useVoice(v)}>
                    Use this
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}
