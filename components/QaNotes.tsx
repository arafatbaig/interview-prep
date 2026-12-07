'use client';

import { useEffect } from 'react';

/**
 * A personal note under every question: where you learned it (a GFG
 * link, a video), or your own way of saying the answer.
 *
 * Notes are keyed by the question text, the same way Practice marks are,
 * so the same question on two pages shares one note, and a rewrite of
 * the answer keeps it. They live in this browser's localStorage.
 */

export const QA_NOTES_KEY = 'qa-notes-v1';

export type QaNote = { q: string; text: string; page: string; at: number };
export type QaNotes = Record<string, QaNote>;

export const keyOf = (q: string) => {
  let h = 0;
  const s = q.replace(/\s+/g, ' ').trim().toLowerCase();
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return `q${h}`;
};

export function readQaNotes(): QaNotes {
  try {
    const raw = localStorage.getItem(QA_NOTES_KEY);
    return raw ? (JSON.parse(raw) as QaNotes) : {};
  } catch {
    return {};
  }
}

export function writeQaNotes(all: QaNotes) {
  try {
    localStorage.setItem(QA_NOTES_KEY, JSON.stringify(all));
  } catch {}
}

/** Plain text with links made clickable, built with DOM nodes so nothing is parsed as HTML. */
export function fillLinked(el: HTMLElement, text: string) {
  el.textContent = '';
  for (const part of text.split(/(https?:\/\/[^\s]+)/g)) {
    if (!part) continue;
    if (/^https?:\/\//.test(part)) {
      const a = document.createElement('a');
      a.href = part;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = part;
      el.append(a);
    } else {
      el.append(document.createTextNode(part));
    }
  }
}

export default function QaNotesHydrator({ page }: { page: string }) {
  useEffect(() => {
    const book = document.querySelector<HTMLElement>('.book');
    if (!book) return;
    const added: HTMLElement[] = [];

    book.querySelectorAll<HTMLElement>('.qa').forEach((qa) => {
      if (qa.querySelector(':scope > .qanote')) return;
      const q = (qa.querySelector('.q')?.textContent || '').replace(/\s+/g, ' ').trim();
      if (!q) return;
      const key = keyOf(q);

      const box = document.createElement('div');
      box.className = 'qanote';

      const view = document.createElement('div');
      view.className = 'qanote-view';
      const label = document.createElement('span');
      label.className = 'qanote-label';
      label.textContent = 'My note';
      const body = document.createElement('p');
      body.className = 'qanote-text';
      view.append(label, body);

      const open = document.createElement('button');
      open.type = 'button';
      open.className = 'qanote-open';

      const editor = document.createElement('div');
      editor.className = 'qanote-editor';
      editor.hidden = true;
      const area = document.createElement('textarea');
      area.rows = 3;
      area.placeholder = 'Where did you learn this? Paste a GFG or YouTube link, or write the answer in your own words.';
      const row = document.createElement('div');
      row.className = 'qanote-row';
      const save = document.createElement('button');
      save.type = 'button';
      save.className = 'qanote-save';
      save.textContent = 'Save';
      const cancel = document.createElement('button');
      cancel.type = 'button';
      cancel.textContent = 'Cancel';
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'qanote-del';
      del.textContent = 'Delete';
      row.append(save, cancel, del);
      editor.append(area, row);

      const render = () => {
        const note = readQaNotes()[key];
        const has = !!note?.text;
        view.hidden = !has;
        if (has) fillLinked(body, note.text);
        open.textContent = has ? '✎ Edit note' : '+ Add note';
        del.hidden = !has;
      };

      const close = () => {
        editor.hidden = true;
        open.hidden = false;
        render();
      };

      open.addEventListener('click', () => {
        area.value = readQaNotes()[key]?.text || '';
        editor.hidden = false;
        open.hidden = true;
        view.hidden = true;
        area.focus();
      });
      save.addEventListener('click', () => {
        const all = readQaNotes();
        const text = area.value.trim();
        if (text) all[key] = { q, text, page, at: Date.now() };
        else delete all[key];
        writeQaNotes(all);
        close();
      });
      cancel.addEventListener('click', close);
      del.addEventListener('click', () => {
        const all = readQaNotes();
        delete all[key];
        writeQaNotes(all);
        close();
      });

      box.append(view, editor, open);
      qa.append(box);
      added.push(box);
      render();
    });

    return () => added.forEach((b) => b.remove());
  }, [page]);

  return null;
}
