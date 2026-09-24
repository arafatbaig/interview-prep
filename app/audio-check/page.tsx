'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

/**
 * A self-test for read-aloud.
 *
 * Speech synthesis fails differently on every device — no voice data, a
 * browser that blocks it, a muted media stream — and none of it is
 * visible from here. This page runs the same calls the Listen button
 * makes and prints exactly what happened, so one screenshot explains it.
 */
export default function AudioCheck() {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [log, setLog] = useState<string[]>([]);
  const [supported, setSupported] = useState<boolean | null>(null);

  const say = useCallback((line: string) => {
    setLog((l) => [...l, `${new Date().toLocaleTimeString()}  ${line}`]);
  }, []);

  useEffect(() => {
    const ok = typeof window !== 'undefined' && 'speechSynthesis' in window;
    setSupported(ok);
    if (!ok) return;
    const read = () => setVoices(speechSynthesis.getVoices());
    read();
    speechSynthesis.addEventListener('voiceschanged', read);
    return () => speechSynthesis.removeEventListener('voiceschanged', read);
  }, []);

  const test = useCallback(() => {
    setLog([]);
    const all = speechSynthesis.getVoices();
    setVoices(all);
    say(`voices available: ${all.length}`);
    say(`browser: ${navigator.userAgent.slice(0, 80)}`);

    const picked =
      all.find((v) => v.lang === 'en-IN') ||
      all.find((v) => v.lang === 'en-GB') ||
      all.find((v) => v.lang.startsWith('en')) ||
      null;
    say(`voice chosen: ${picked ? `${picked.name} (${picked.lang})` : 'system default'}`);

    const u = new SpeechSynthesisUtterance(
      'Testing one two three. If you can hear this sentence, read aloud works on this device.'
    );
    if (picked) u.voice = picked;
    u.onstart = () => say('✅ onstart — the engine began speaking');
    u.onend = () => say('✅ onend — finished cleanly');
    u.onerror = (e) => say(`❌ onerror: ${e.error}`);

    speechSynthesis.cancel();
    setTimeout(() => {
      speechSynthesis.speak(u);
      say('speak() called');
      setTimeout(() => {
        say(
          `after 2s → speaking:${speechSynthesis.speaking} pending:${speechSynthesis.pending} paused:${speechSynthesis.paused}`
        );
      }, 2000);
    }, 120);
  }, [say]);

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
          <span>Tap the button, then tell me what it prints</span>
        </p>
      </header>

      <div className="book" style={{ paddingTop: 18 }}>
        {supported === false && (
          <div className="warnbox">
            <span className="lab">Not supported</span>
            <p>This browser has no speech synthesis at all. Try Chrome.</p>
          </div>
        )}

        <p>
          <b>Turn the media volume up first</b> — text-to-speech plays on the media stream, not the
          ringer, so a silent phone stays silent even when everything else is right.
        </p>

        <p>
          <button type="button" className="pracstart" onClick={test}>
            ▶ Play test sentence
          </button>
        </p>

        {log.length > 0 && (
          <pre>
            <code>{log.join('\n')}</code>
          </pre>
        )}

        <h3>Voices this device has ({voices.length})</h3>
        {voices.length === 0 ? (
          <p>
            None. That is the problem: install <b>Google Text-to-Speech</b> from the Play Store, then
            enable it in <b>Settings → Accessibility → Text-to-speech output</b> and download an English
            voice.
          </p>
        ) : (
          <ul>
            {voices.slice(0, 25).map((v) => (
              <li key={`${v.name}-${v.lang}`}>
                {v.name} — <code>{v.lang}</code>
                {v.default ? ' (default)' : ''}
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}
