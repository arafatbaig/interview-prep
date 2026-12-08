/**
 * Builds content/interview-mern.html — the MERN Stack Prep 2026 section.
 *
 * Questions and topic order come from scripts/mern-questions.json.
 * Answers come from scripts/mern/NN.html, one file per topic, in order.
 *
 * The build refuses to write if any question in the JSON is missing its
 * answer, appears out of order, or an answer file has an extra question —
 * so a question can never be silently skipped.
 *
 *   node scripts/build-mern.mjs
 */
import fs from 'node:fs';

// interview-mern.html was restructured by hand into study steps (Dec 2026).
// Running this would overwrite that, so it is disabled.
throw new Error('build-mern.mjs is disabled: interview-mern.html is now edited directly');
import path from 'node:path';

const root = process.cwd();
const dir = path.join(root, 'content');
const src = JSON.parse(fs.readFileSync(path.join(root, 'scripts/mern-questions.json'), 'utf8'));

const DOCS = {
  'MDN JavaScript': 'https://developer.mozilla.org/en-US/docs/Web/JavaScript',
  'Node docs': 'https://nodejs.org/docs/latest/api/',
  'Express docs': 'https://expressjs.com/en/5x/api.html',
  'react.dev': 'https://react.dev/learn',
  'MongoDB manual': 'https://www.mongodb.com/docs/manual/',
  'Next.js docs': 'https://nextjs.org/docs',
  'AWS docs': 'https://docs.aws.amazon.com/',
  'OWASP Top 10': 'https://owasp.org/www-project-top-ten/',
  'Docker docs': 'https://docs.docker.com/',
};

const strip = (s) =>
  s
    .replace(/<[^>]+>/g, '')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&rarr;/g, '→')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Compare questions loosely: same words, ignoring markup and punctuation. */
const norm = (s) => strip(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const search = (q) => `https://duckduckgo.com/?q=${encodeURIComponent(q)}`;

const problems = [];
let total = 0;
const parts = [];

src.topics.forEach((t, i) => {
  const file = path.join(root, 'scripts/mern', `${String(i + 1).padStart(2, '0')}.html`);
  if (!fs.existsSync(file)) {
    problems.push(`missing answer file for "${t.topic}": ${path.basename(file)}`);
    return;
  }
  let body = fs.readFileSync(file, 'utf8');

  const expected = t.levels.flatMap((l) => l.questions);
  const found = [...body.matchAll(/<p class="q">([\s\S]*?)<\/p>/g)].map((m) => m[1]);

  expected.forEach((q, k) => {
    if (!found[k]) problems.push(`${t.topic}: no answer for #${k + 1} "${strip(q)}"`);
    else if (norm(found[k]) !== norm(q))
      problems.push(`${t.topic}: #${k + 1} expected "${strip(q)}" but found "${strip(found[k])}"`);
  });
  if (found.length > expected.length)
    problems.push(`${t.topic}: ${found.length - expected.length} extra question(s) in the answer file`);

  total += expected.length;

  // Reference links go under each answer, after its last paragraph.
  body = body.replace(
    /(<div class="qa">\s*<p class="q">([\s\S]*?)<\/p>[\s\S]*?)(\n\s*<\/div>)/g,
    (_, inner, q, close) => {
      const plain = strip(q);
      const gfg = search(`site:geeksforgeeks.org ${t.topic} ${plain}`);
      const web = search(`${t.topic} ${plain} interview answer`);
      return (
        `${inner}\n    <p class="qlinks"><span>Read more</span>` +
        `<a href="${gfg}" target="_blank" rel="noopener">GfG</a>` +
        `<a href="${web}" target="_blank" rel="noopener">Search</a></p>${close}`
      );
    }
  );

  const doc = DOCS[t.doc];
  parts.push(
    `  <h3>${t.topic}</h3>` +
      (doc ? `\n  <p class="qdoc"><a href="${doc}" target="_blank" rel="noopener">${t.doc} &rarr;</a></p>` : '') +
      `\n\n${body.trimEnd()}`
  );
});

if (problems.length) {
  console.error(`Refusing to build — ${problems.length} problem(s):\n  ` + problems.join('\n  '));
  process.exit(1);
}

parts.push('  <h3>Study tips</h3>');
for (const [heading, items] of Object.entries(src.tips)) {
  parts.push(`  <h4>${heading}</h4>\n  <ul>\n` + items.map((i) => `    <li>${i}</li>`).join('\n') + `\n  </ul>`);
}

const html =
  `  <p class="lede">${total} MERN interview questions, each in six parts: a one-line answer, a simple ` +
  `explanation, points to remember, a practice example, senior follow-ups and the professional interview ` +
  `answer. Every answer links to GeeksforGeeks and a wider search if you want to go deeper.</p>\n\n` +
  parts.join('\n\n') +
  '\n';

fs.writeFileSync(path.join(dir, 'interview-mern.html'), html);

const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
let entry = manifest.interview.find((s) => s.file === 'interview-mern.html');
if (!entry) {
  entry = { slug: 'mern', file: 'interview-mern.html' };
  manifest.interview.push(entry);
}
const text = strip(html.replace(/<pre[\s\S]*?<\/pre>/g, ' '));
Object.assign(entry, {
  title: src.title,
  words: text.split(' ').length,
  questions: total,
  figures: 0,
  excerpt: text.slice(0, 220),
  search: text.slice(0, 16000),
});
manifest.interview.forEach((s, i) => {
  s.order = i + 1;
  s.num = 'Section ' + String(i + 1).padStart(2, '0');
});
fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

console.log(`interview-mern.html: ${total} questions answered across ${src.topics.length} topics, ${entry.words} words`);
