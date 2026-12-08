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
  hidden?: boolean;
}[] = [
  {
    key: 'interview',
    title: 'The Interview Book',
    short: 'Interview',
    tagline:
      'Your introduction and all three projects in your own words, plus every skill question with its answer -- MERN, system design, security and the questions this JD will ask.',
    accent: '#0B5D6B',
  },
  {
    key: 'dsa',
    title: 'DSA Problems',
    short: 'DSA',
    tagline:
      '52 LeetCode problems grouped by pattern, plus the live-compiler coding round split into JavaScript, React and Node. Questions only -- solve them yourself.',
    accent: '#7A4E9B',
    // Moved into MERN Stack Prep (steps 2, 4, 7, 9, 16). Pages still build so old links work.
    hidden: true,
  },
];

/** Books shown in the menu, home page, print and stats. */
export const SHOWN_BOOKS = BOOKS.filter((b) => !b.hidden);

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

/* ------------------------------------------------------------------
   Site statistics, counted from the content rather than asserted.

   The home page used to claim 635 questions, which double-counted the
   index section against the sections that answer those same questions.
   These numbers are computed at build time, so the page cannot drift
   from the content again.
   ------------------------------------------------------------------ */

const STOP = new Set([
  'what', 'is', 'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'do', 'you', 'how', 'why',
  'explain', 'are', 'for', 'it', 'its', 'with', 'your', 'them', 'that', 'this', 'would',
  'does', 'can', 'use', 'using', 'when', 'which', 'their', 'there',
]);

const words = (q: string) =>
  new Set(
    q
      .replace(/<[^>]+>/g, ' ')
      .replace(/&[a-z]+;/g, ' ')
      .toLowerCase()
      .replace(/[^a-z0-9 ]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP.has(w))
  );

const alike = (a: Set<string>, b: Set<string>) => {
  if (!a.size || !b.size) return false;
  let shared = 0;
  for (const w of a) if (b.has(w)) shared++;
  return shared / Math.min(a.size, b.size) >= 0.8;
};

let statsCache: SiteStats | null = null;

export type SiteStats = {
  sections: number;
  answered: number;
  listed: number;
  unique: number;
  code: number;
  figures: number;
  words: number;
};

export function getSiteStats(): SiteStats {
  if (statsCache) return statsCache;

  const all = SHOWN_BOOKS.flatMap((b) => getSections(b.key));
  const seen: Set<string>[] = [];
  let answered = 0;
  let listed = 0;
  let code = 0;

  for (const section of all) {
    const html = fs.readFileSync(path.join(contentDir, section.file), 'utf8');
    const asked = [...html.matchAll(/<p class="q">([\s\S]*?)<\/p>/g)].map((m) => m[1]);
    const indexed = [...html.matchAll(/<span class="qt">([\s\S]*?)<\/span>/g)].map((m) => m[1]);
    answered += asked.length;
    listed += indexed.length;
    code += (html.match(/<pre>/g) || []).length;

    for (const q of [...asked, ...indexed]) {
      const key = words(q);
      if (!seen.some((s) => alike(key, s))) seen.push(key);
    }
  }

  statsCache = {
    sections: all.length,
    answered,
    listed,
    unique: seen.length,
    code,
    figures: all.reduce((a, s) => a + s.figures, 0),
    words: all.reduce((a, s) => a + s.words, 0),
  };
  return statsCache;
}
