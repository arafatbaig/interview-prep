/**
 * Builds content/interview-mustknow.html — "Must-know answers".
 *
 * The answered material for everything the MERN section does not cover:
 * PostgreSQL, Redis, TypeScript, CSS and accessibility, Next.js, Redux,
 * GraphQL, WebSockets, security, AWS and system design.
 *
 * It is assembled from answer files already written and reviewed, rather
 * than rewritten, and deduplicated twice:
 *
 *   1. against itself — two source files both cover Postgres and Redis
 *   2. against the MERN section — so no question is answered twice
 *
 * Similar questions are matched on their content words, not exact text,
 * because the same question is phrased differently in each source.
 *
 *   node scripts/build-mustknow.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const dir = path.join(root, 'content');

/* Source file + heading → the topic it belongs to in the new section.
   Order here is the order of the finished section. */
const TOPICS = [
  { topic: 'PostgreSQL', doc: ['PostgreSQL docs', 'https://www.postgresql.org/docs/current/'],
    from: [['interview-03-jd.html', 'PostgreSQL'], ['interview-03-jdq.html', 'PostgreSQL']] },
  { topic: 'Redis', doc: ['Redis docs', 'https://redis.io/docs/latest/'],
    from: [['interview-03-jd.html', 'Redis'], ['interview-03-jdq.html', 'Redis']] },
  { topic: 'TypeScript', doc: ['TS handbook', 'https://www.typescriptlang.org/docs/handbook/intro.html'],
    from: [['interview-04-ts.html', null], ['interview-03-jd.html', 'TypeScript'], ['interview-03-jdq.html', 'TypeScript']] },
  { topic: 'Next.js, Redux & GraphQL', doc: ['Next.js docs', 'https://nextjs.org/docs'],
    from: [['interview-07-eco.html', null], ['interview-03-jd.html', 'Next.js &amp; React'], ['interview-03-jdq.html', 'Next.js &amp; React']] },
  { topic: 'Real-time & WebSockets', doc: ['Socket.IO docs', 'https://socket.io/docs/v4/'],
    from: [['interview-03-jd.html', 'Real-time'], ['interview-03-jdq.html', 'Real-time &amp; Socket.IO']] },
  { topic: 'Fastify & REST APIs', doc: ['Fastify docs', 'https://fastify.dev/docs/latest/'],
    from: [['interview-03-jd.html', 'Fastify &amp; Node'], ['interview-03-jd.html', 'REST'], ['interview-03-jdq.html', 'Fastify &amp; Node']] },
  { topic: 'Billing & money', doc: null,
    from: [['interview-03-jd.html', 'Billing']] },
  { topic: 'Security & HTTP', doc: ['OWASP Top 10', 'https://owasp.org/www-project-top-ten/'],
    from: [['interview-10-security.html', null]] },
  { topic: 'CSS, HTML & accessibility', doc: ['MDN CSS', 'https://developer.mozilla.org/en-US/docs/Web/CSS'],
    from: [['interview-06-css.html', null]] },
  { topic: 'AWS & system design', doc: ['AWS docs', 'https://docs.aws.amazon.com/'],
    from: [['interview-11-aws.html', null]] },
];

const strip = (s) =>
  s.replace(/<[^>]+>/g, ' ')
    .replace(/&mdash;/g, '—').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ').replace(/&rarr;/g, '→').replace(/\s+/g, ' ').trim();

const STOP = new Set(['what', 'is', 'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'do', 'you',
  'how', 'why', 'explain', 'are', 'for', 'it', 'its', 'with', 'your', 'them', 'that', 'this',
  'would', 'does', 'can', 'use', 'using', 'when', 'which', 'their', 'there']);

const keywords = (q) =>
  new Set(strip(q).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)));

/** Two questions count as the same when their content words mostly agree. */
function similar(a, b) {
  if (!a.size || !b.size) return false;
  let shared = 0;
  for (const w of a) if (b.has(w)) shared++;
  return shared / Math.min(a.size, b.size) >= 0.8;
}

/** Read one file as [{ heading, qa: [html, …] }]. */
function parseFile(file) {
  const html = fs.readFileSync(path.join(dir, file), 'utf8');
  const out = [];
  let heading = null;
  let cursor = 0;
  const token = /<h3>([\s\S]*?)<\/h3>|<div class="qa">[\s\S]*?\n  <\/div>/g;
  let m;
  while ((m = token.exec(html))) {
    if (m[1] !== undefined) heading = m[1].trim();
    else {
      let group = out.find((g) => g.heading === heading);
      if (!group) out.push((group = { heading, qa: [] }));
      group.qa.push(m[0]);
    }
    cursor = token.lastIndex;
  }
  return out;
}

const cache = new Map();
const fileGroups = (file) => {
  if (!cache.has(file)) cache.set(file, parseFile(file));
  return cache.get(file);
};

/* Questions already answered in the MERN section must not appear again. */
const mern = JSON.parse(fs.readFileSync(path.join(root, 'scripts/mern-questions.json'), 'utf8'));
const mernKeys = mern.topics.flatMap((t) => t.levels.flatMap((l) => l.questions)).map(keywords);

const seen = [];
const parts = [];
let total = 0;
const report = [];

for (const spec of TOPICS) {
  const kept = [];

  for (const [file, heading] of spec.from) {
    if (!fs.existsSync(path.join(dir, file))) continue;
    for (const group of fileGroups(file)) {
      if (heading !== null && group.heading !== heading) continue;
      for (const qa of group.qa) {
        const q = (qa.match(/<p class="q">([\s\S]*?)<\/p>/) || [])[1];
        if (!q) continue;
        const key = keywords(q);
        if (seen.some((k) => similar(key, k))) continue;        // duplicate within this section
        if (mernKeys.some((k) => similar(key, k))) continue;     // already answered in MERN
        seen.push(key);
        kept.push(qa);
      }
    }
  }

  if (!kept.length) continue;
  total += kept.length;
  report.push(`${String(kept.length).padStart(3)}  ${spec.topic}`);

  parts.push(
    `  <h3>${spec.topic}</h3>` +
      (spec.doc
        ? `\n  <p class="qdoc"><a href="${spec.doc[1]}" target="_blank" rel="noopener">${spec.doc[0]} &rarr;</a></p>`
        : '') +
      '\n\n' +
      kept.join('\n\n')
  );
}

const html =
  `  <p class="lede">The must-know answers for everything the MERN section does not cover &mdash; ` +
  `PostgreSQL, Redis, TypeScript, Next.js, real-time, security, CSS and AWS. ${total} questions, each ` +
  `with a full answer you can listen to. Nothing here repeats a MERN question.</p>\n\n` +
  parts.join('\n\n') +
  '\n';

fs.writeFileSync(path.join(dir, 'interview-mustknow.html'), html);

const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
let entry = manifest.interview.find((s) => s.file === 'interview-mustknow.html');
if (!entry) {
  entry = { slug: 'mustknow', file: 'interview-mustknow.html' };
  const at = manifest.interview.findIndex((s) => s.slug === 'mern');
  manifest.interview.splice(at >= 0 ? at + 1 : manifest.interview.length, 0, entry);
}
const text = strip(html.replace(/<pre[\s\S]*?<\/pre>/g, ' '));
Object.assign(entry, {
  title: 'Must-know answers — Postgres, Redis, TypeScript & more',
  words: text.split(' ').length,
  questions: total,
  figures: (html.match(/<figure/g) || []).length,
  excerpt: text.slice(0, 220),
  search: text.slice(0, 16000),
});
manifest.interview.forEach((s, i) => {
  s.order = i + 1;
  s.num = 'Section ' + String(i + 1).padStart(2, '0');
});
fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

console.log(report.join('\n'));
console.log(`\ninterview-mustknow.html: ${total} answered questions, ${entry.words} words`);
