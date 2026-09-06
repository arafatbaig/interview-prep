import fs from 'node:fs';
import path from 'node:path';

export type BookKey = 'interview' | 'dsa';

export type Section = {
  slug: string;
  num: string;
  title: string;
  order: number;
  file: string;
  words: number;
  questions: number;
  figures: number;
  excerpt: string;
  search: string;
};

type Manifest = Record<BookKey, Section[]> & {
  interviewMeta: { dek: string };
  dsaMeta: { dek: string };
};

const contentDir = path.join(process.cwd(), 'content');

let cache: Manifest | null = null;

function manifest(): Manifest {
  if (!cache) {
    cache = JSON.parse(
      fs.readFileSync(path.join(contentDir, 'manifest.json'), 'utf8')
    ) as Manifest;
  }
  return cache;
}

export const BOOKS: {
  key: BookKey;
  title: string;
  short: string;
  tagline: string;
  accent: string;
}[] = [
  {
    key: 'interview',
    title: 'The Complete Interview Book',
    short: 'Interview',
    tagline:
      'Your Workzaa project, JavaScript, TypeScript, React, CSS, Node, MongoDB, security, AWS and system design, patterns, DevOps and the non-technical half.',
    accent: '#0B5D6B',
  },
  {
    key: 'dsa',
    title: 'The DSA Book',
    short: 'DSA',
    tagline:
      'Every pattern that gets asked at three-plus years — templates, worked problems with full solutions, JavaScript traps and a four-week plan.',
    accent: '#7A4E9B',
  },
];

export function getSections(book: BookKey): Section[] {
  return manifest()[book];
}

export function getSection(book: BookKey, slug: string): Section | undefined {
  return getSections(book).find((s) => s.slug === slug);
}

export function getNeighbours(book: BookKey, slug: string) {
  const all = getSections(book);
  const i = all.findIndex((s) => s.slug === slug);
  return {
    prev: i > 0 ? all[i - 1] : null,
    next: i >= 0 && i < all.length - 1 ? all[i + 1] : null,
  };
}

export function getSectionHtml(section: Section): string {
  return fs.readFileSync(path.join(contentDir, section.file), 'utf8');
}

export function getBookMeta(book: BookKey) {
  const m = manifest();
  const meta = BOOKS.find((b) => b.key === book)!;
  const sections = getSections(book);
  return {
    ...meta,
    dek: book === 'interview' ? m.interviewMeta.dek : m.dsaMeta.dek,
    sections: sections.length,
    questions: sections.reduce((a, s) => a + s.questions, 0),
    words: sections.reduce((a, s) => a + s.words, 0),
    figures: sections.reduce((a, s) => a + s.figures, 0),
  };
}

export function allSectionParams() {
  return BOOKS.flatMap((b) =>
    getSections(b.key).map((s) => ({ book: b.key, slug: s.slug }))
  );
}
