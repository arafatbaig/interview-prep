/**
 * Builds the questions-only section.
 *
 * Every question in the interview book, listed with no answers, grouped by
 * the section it came from. It is generated rather than written so it can
 * never drift from the sections it mirrors: rewrite an answer, re-run this.
 *
 *   node scripts/build-questions.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const dir = path.join(process.cwd(), 'content');
const OUT = 'interview-questions.html';

const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));

/** Pull the inner HTML of every <p class="q"> in document order. */
function questionsIn(html) {
  const out = [];
  const re = /<p class="q">([\s\S]*?)<\/p>/g;
  let m;
  while ((m = re.exec(html))) {
    out.push(m[1].replace(/\s+/g, ' ').trim());
  }
  return out;
}

const groups = [];
let total = 0;

for (const section of manifest.interview) {
  if (section.file === OUT) continue;
  const html = fs.readFileSync(path.join(dir, section.file), 'utf8');
  const questions = questionsIn(html);
  if (!questions.length) continue;
  groups.push({ title: section.title, order: section.order, questions });
  total += questions.length;
}

const body = groups
  .map(
    (g) =>
      `  <h3>${g.title}</h3>\n  <ol class="qonly">\n` +
      g.questions.map((q) => `    <li>${q}</li>`).join('\n') +
      `\n  </ol>\n`
  )
  .join('\n');

const html =
  `  <p class="lede">Every question in this book, with no answers &mdash; ${total} of them, in the order\n` +
  `  they appear. Cover the page, work down the list, and say each answer out loud. The ones you stumble on\n` +
  `  are your revision list; go back to that section for the answer.</p>\n\n` +
  body;

fs.writeFileSync(path.join(dir, OUT), html);

// Keep the manifest honest about what was just generated.
const text = html
  .replace(/<[^>]+>/g, ' ')
  .replace(/&mdash;/g, '—')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ')
  .trim();

const entry = manifest.interview.find((s) => s.file === OUT);
if (entry) {
  entry.words = text.split(' ').length;
  entry.questions = total;
  entry.figures = 0;
  entry.excerpt = text.slice(0, 220);
  entry.search = text.slice(0, 16000);
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
}

console.log(`${OUT}: ${total} questions across ${groups.length} sections`);
