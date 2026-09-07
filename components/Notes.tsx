'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

type Note = {
  id: string;
  question: string;
  detail: string;
  section: string;
  createdAt: number;
  done: boolean;
};

type SectionOption = { value: string; label: string };

const KEY = 'prep-notes-v1';

function read(): Note[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Note[]) : [];
  } catch {
    return [];
  }
}

function write(notes: Note[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(notes));
  } catch {}
}

export default function Notes({ sections }: { sections: SectionOption[] }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [question, setQuestion] = useState('');
  const [detail, setDetail] = useState('');
  const [section, setSection] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [filter, setFilter] = useState<'open' | 'done' | 'all'>('open');
  const [toast, setToast] = useState('');
  const [importing, setImporting] = useState(false);
  const [importText, setImportText] = useState('');

  useEffect(() => setNotes(read()), []);

  const save = useCallback((next: Note[]) => {
    setNotes(next);
    write(next);
  }, []);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2200);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;

    if (editing) {
      save(
        notes.map((n) =>
          n.id === editing ? { ...n, question: q, detail: detail.trim(), section } : n
        )
      );
      setEditing(null);
      flash('Updated');
    } else {
      const note: Note = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        question: q,
        detail: detail.trim(),
        section,
        createdAt: Date.now(),
        done: false,
      };
      save([note, ...notes]);
      flash('Saved');
    }
    setQuestion('');
    setDetail('');
  };

  const startEdit = (n: Note) => {
    setEditing(n.id);
    setQuestion(n.question);
    setDetail(n.detail);
    setSection(n.section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEdit = () => {
    setEditing(null);
    setQuestion('');
    setDetail('');
  };

  const toggle = (id: string) =>
    save(notes.map((n) => (n.id === id ? { ...n, done: !n.done } : n)));

  const remove = (id: string) => save(notes.filter((n) => n.id !== id));

  const visible = useMemo(
    () =>
      notes.filter((n) =>
        filter === 'all' ? true : filter === 'done' ? n.done : !n.done
      ),
    [notes, filter]
  );

  const asText = useCallback(() => {
    const open = notes.filter((n) => !n.done);
    if (open.length === 0) return '';
    return open
      .map((n) => {
        const where = n.section
          ? sections.find((s) => s.value === n.section)?.label ?? n.section
          : 'unfiled';
        return `— ${n.question}\n  section: ${where}${n.detail ? `\n  note: ${n.detail}` : ''}`;
      })
      .join('\n\n');
  }, [notes, sections]);

  const copyAll = async () => {
    const text = asText();
    if (!text) return flash('Nothing open to copy');
    try {
      await navigator.clipboard.writeText(text);
      flash(`Copied ${notes.filter((n) => !n.done).length} notes`);
    } catch {
      flash('Copy failed — select the text below instead');
    }
  };

  const doImport = () => {
    try {
      const incoming = JSON.parse(importText) as Note[];
      if (!Array.isArray(incoming)) throw new Error('not an array');
      const ids = new Set(notes.map((n) => n.id));
      const merged = [...notes, ...incoming.filter((n) => n.id && !ids.has(n.id))];
      save(merged.sort((a, b) => b.createdAt - a.createdAt));
      setImportText('');
      setImporting(false);
      flash(`Merged ${incoming.length} notes`);
    } catch {
      flash('That does not look like exported notes');
    }
  };

  const openCount = notes.filter((n) => !n.done).length;

  return (
    <div className="notes">
      <form className="notesform" onSubmit={submit}>
        <label className="nlabel" htmlFor="q">
          {editing ? 'Edit note' : 'Question or note'}
        </label>
        <input
          id="q"
          className="ninput"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="e.g. They asked how I'd shard Postgres — no good answer"
          autoComplete="off"
        />

        <label className="nlabel" htmlFor="d">
          Detail <span className="opt">optional</span>
        </label>
        <textarea
          id="d"
          className="ninput ntext"
          value={detail}
          onChange={(e) => setDetail(e.target.value)}
          placeholder="What you said, what you wished you'd said, anything to look up"
          rows={3}
        />

        <label className="nlabel" htmlFor="s">
          Belongs in <span className="opt">optional</span>
        </label>
        <select
          id="s"
          className="ninput"
          value={section}
          onChange={(e) => setSection(e.target.value)}
        >
          <option value="">Not sure yet</option>
          {sections.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>

        <div className="nactions">
          <button type="submit" className="iconbtn nprimary">
            {editing ? 'Save changes' : 'Add note'}
          </button>
          {editing && (
            <button type="button" className="iconbtn" onClick={cancelEdit}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="nbar">
        <div className="nfilters">
          {(['open', 'done', 'all'] as const).map((f) => (
            <button
              key={f}
              className="iconbtn"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
            >
              {f === 'open' ? `Open (${openCount})` : f === 'done' ? 'Done' : 'All'}
            </button>
          ))}
        </div>
        <div className="nfilters">
          <button className="iconbtn" onClick={copyAll}>Copy for Claude</button>
          <button className="iconbtn" onClick={() => setImporting((v) => !v)}>
            {importing ? 'Close import' : 'Import'}
          </button>
        </div>
      </div>

      {toast && <p className="ntoast">{toast}</p>}

      {importing && (
        <div className="nimport">
          <p>
            Paste the JSON exported from your other device. Notes already here are kept;
            duplicates are skipped.
          </p>
          <textarea
            className="ninput ntext"
            rows={4}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder='[{"id":"…","question":"…"}]'
          />
          <div className="nactions">
            <button className="iconbtn nprimary" onClick={doImport}>Merge</button>
            <button
              className="iconbtn"
              onClick={async () => {
                await navigator.clipboard.writeText(JSON.stringify(notes));
                flash('All notes copied as JSON');
              }}
            >
              Copy JSON from this device
            </button>
          </div>
        </div>
      )}

      {visible.length === 0 ? (
        <p className="nempty">
          {notes.length === 0
            ? 'Nothing yet. Add a question the moment it happens — after an interview, or while reading.'
            : `No ${filter} notes.`}
        </p>
      ) : (
        <ul className="nlist">
          {visible.map((n) => (
            <li key={n.id} className={n.done ? 'done' : undefined}>
              <input
                type="checkbox"
                checked={n.done}
                onChange={() => toggle(n.id)}
                aria-label={n.done ? 'Mark as open' : 'Mark as done'}
              />
              <div>
                <p className="nq">{n.question}</p>
                {n.detail && <p className="nd">{n.detail}</p>}
                <p className="nmeta">
                  {n.section
                    ? sections.find((s) => s.value === n.section)?.label ?? n.section
                    : 'Unfiled'}
                  {' · '}
                  {new Date(n.createdAt).toLocaleDateString()}
                </p>
              </div>
              <div className="nrow-actions">
                <button className="iconbtn" onClick={() => startEdit(n)}>Edit</button>
                <button className="iconbtn" onClick={() => remove(n.id)}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {openCount > 0 && (
        <details className="nexport">
          <summary>Plain text of open notes</summary>
          <pre>{asText()}</pre>
        </details>
      )}
    </div>
  );
}
