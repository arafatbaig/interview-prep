'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { readQaNotes, writeQaNotes, type QaNotes } from './QaNotes';

/** Every note written under a question, in one list on the Notes page. */
export default function QaNotesList() {
  const [notes, setNotes] = useState<QaNotes>({});
  useEffect(() => setNotes(readQaNotes()), []);

  const list = Object.entries(notes).sort((a, b) => b[1].at - a[1].at);

  const remove = (key: string) => {
    const next = { ...notes };
    delete next[key];
    writeQaNotes(next);
    setNotes(next);
  };

  return (
    <section className="qanotelist">
      <h2>Notes on questions</h2>
      {list.length === 0 ? (
        <p className="qanote-empty">
          No notes yet. Open any section and press &quot;+ Add note&quot; under a question.
        </p>
      ) : (
        <ul>
          {list.map(([key, n]) => (
            <li key={key}>
              <Link href={`/${n.page}`} className="qanote-q">{n.q}</Link>
              <p className="qanote-text">
                {n.text.split(/(https?:\/\/[^\s]+)/g).map((part, i) =>
                  /^https?:\/\//.test(part) ? (
                    <a key={i} href={part} target="_blank" rel="noopener noreferrer">{part}</a>
                  ) : (
                    part
                  )
                )}
              </p>
              <button type="button" className="qanote-del" onClick={() => remove(key)}>Delete</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
