/**
 * Builds content/interview-mern.html from scripts/mern-questions.json.
 *
 * Same shape as the other question list: questions only, each one linking
 * out to GeeksforGeeks and a wider search, each topic to official docs.
 *
 *   node scripts/build-mern.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const dir = path.join(process.cwd(), 'content');
const src = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'scripts/mern-questions.json'), 'utf8'));

const DOCS = {
  'MDN JavaScript': 'https://developer.mozilla.org/en-US/docs/Web/JavaScript',
  'Node docs': 'https://nodejs.org/docs/latest/api/',
  'Express docs': 'https://expressjs.com/en/4x/api.html',
  'react.dev': 'https://react.dev/learn',
  'MongoDB manual': 'https://www.mongodb.com/docs/manual/',
  'Next.js docs': 'https://nextjs.org/docs',
  'AWS docs': 'https://docs.aws.amazon.com/',
  'OWASP Top 10': 'https://owasp.org/www-project-top-ten/',
  'Docker docs': 'https://docs.docker.com/',
};

const strip = (s) =>
  s.replace(/<[^>]+>/g, '').replace(/&mdash;/g, '—').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

const search = (q) => `https://duckduckgo.com/?q=${encodeURIComponent(q)}`;

let total = 0;
const parts = [];

for (const t of src.topics) {
  const doc = DOCS[t.doc];
  parts.push(
    `  <h3>${t.topic}</h3>` +
      (doc
        ? `\n  <p class="qdoc"><a href="${doc}" target="_blank" rel="noopener">${t.doc} &rarr;</a></p>`
        : '')
  );

  for (const level of t.levels) {
    parts.push(`  <h4>${level.level}</h4>`);
    const items = level.questions
      .map((q) => {
        const plain = strip(q);
        const gfg = search(`site:geeksforgeeks.org ${t.topic} ${plain}`);
        const web = search(`${t.topic} ${plain} interview answer`);
        total++;
        return (
          `    <li><span class="qt">${q}</span><span class="qlinks">` +
          `<a href="${gfg}" target="_blank" rel="noopener">GfG</a>` +
          `<a href="${web}" target="_blank" rel="noopener">Search</a></span></li>`
        );
      })
      .join('\n');
    parts.push(`  <ol class="qonly">\n${items}\n  </ol>`);
  }
}

parts.push('  <h3>Study tips</h3>');
for (const [heading, items] of Object.entries(src.tips)) {
  parts.push(
    `  <h4>${heading}</h4>\n  <ul>\n` + items.map((i) => `    <li>${i}</li>`).join('\n') + `\n  </ul>`
  );
}

const html =
  `  <p class="lede">${src.lede.replace(/—/g, '&mdash;')} <b>${total} questions.</b></p>\n\n` +
  parts.join('\n\n') +
  '\n';

fs.writeFileSync(path.join(dir, 'interview-mern.html'), html);

/* Register it, then keep the counts honest. */
const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
let entry = manifest.interview.find((s) => s.file === 'interview-mern.html');
if (!entry) {
  entry = { slug: 'mern', file: 'interview-mern.html' };
  manifest.interview.push(entry);
}
const text = strip(html);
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

console.log(`interview-mern.html: ${total} questions across ${src.topics.length} topics`);
