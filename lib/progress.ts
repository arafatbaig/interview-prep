'use client';

const KEY = 'prep-progress-v1';

export function readDone(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    return {};
  }
}

export function setDone(key: string, value: boolean) {
  try {
    const all = readDone();
    if (value) all[key] = true;
    else delete all[key];
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {}
}
