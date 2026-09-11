/**
 * Builds the two questions-only sections.
 *
 *   content/interview-questions.html  — every skill question, grouped by skill
 *   content/dsa-questions.html        — every DSA problem, grouped by pattern
 *
 * No answers. Each question carries reference links instead, so the
 * explanation comes from GeeksforGeeks, MDN, the official docs or LeetCode
 * rather than from this book.
 *
 * Links are searches, not deep links: a search URL built from the question
 * always resolves, where a guessed article path would eventually 404.
 *
 *   node scripts/build-questions.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const dir = path.join(process.cwd(), 'content');
const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));

/* The sections that are answers-in-your-own-words, not skill questions.
   They stay in the book untouched and are not harvested. */
const KEEP_WHOLE = new Set(['intro', 'project', 'onsite', 'questions', 'dsa-questions']);

/* Meta sections — advice about interviews, not questions about a skill. */
const NOT_A_SKILL = new Set(['strategy', 'day']);

const strip = (s) =>
  s
    .replace(/<[^>]+>/g, '')
    .replace(/&mdash;/g, '—')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/* ---------------------------------------------------------------- links */

function gfg(q, topic) {
  const terms = encodeURIComponent(`site:geeksforgeeks.org ${topic} ${q}`);
  return `https://duckduckgo.com/?q=${terms}`;
}
function web(q, topic) {
  return `https://duckduckgo.com/?q=${encodeURIComponent(`${topic} ${q} interview`)}`;
}
function leet(title) {
  return `https://leetcode.com/problemset/?search=${encodeURIComponent(title)}`;
}

/** The official documentation worth having one tap away, per skill group. */
const DOCS = [
  [/react/i, 'react.dev', 'https://react.dev/learn'],
  [/next|redux|graphql|websocket/i, 'Next.js docs', 'https://nextjs.org/docs'],
  [/javascript/i, 'MDN JavaScript', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript'],
  [/typescript/i, 'TS handbook', 'https://www.typescriptlang.org/docs/handbook/intro.html'],
  [/css|html|accessib/i, 'MDN CSS', 'https://developer.mozilla.org/en-US/docs/Web/CSS'],
  [/node|express/i, 'Node docs', 'https://nodejs.org/docs/latest/api/'],
  [/mongo/i, 'MongoDB manual', 'https://www.mongodb.com/docs/manual/'],
  [/postgres|redis|real-time/i, 'PostgreSQL docs', 'https://www.postgresql.org/docs/current/'],
  [/backend fundamentals/i, 'Redis docs', 'https://redis.io/docs/latest/'],
  [/security|http/i, 'OWASP Top 10', 'https://owasp.org/www-project-top-ten/'],
  [/aws|system design/i, 'AWS docs', 'https://docs.aws.amazon.com/'],
  [/docker|git|linux|ci\/cd/i, 'Docker docs', 'https://docs.docker.com/'],
  [/pattern|solid/i, 'Refactoring Guru', 'https://refactoring.guru/design-patterns'],
];

function docFor(title) {
  const hit = DOCS.find(([re]) => re.test(title));
  return hit ? { label: hit[1], href: hit[2] } : null;
}

/** A short search keyword for the group, so "What is an index?" finds the right index. */
function topicOf(title) {
  return strip(title).replace(/&/g, ' ').replace(/—.*$/, '').replace(/,.*$/, '').trim();
}

/* ------------------------------------------------------------- harvest */

function group(title, questions, linkFor) {
  const doc = docFor(title);
  const head =
    `  <h3>${esc(strip(title))}</h3>\n` +
    (doc
      ? `  <p class="qdoc"><a href="${doc.href}" target="_blank" rel="noopener">${doc.label} &rarr;</a></p>\n`
      : '');

  const items = questions
    .map((q) => {
      const plain = strip(q);
      const l = linkFor(plain, topicOf(title));
      const links = l
        .map((x) => `<a href="${x.href}" target="_blank" rel="noopener">${x.label}</a>`)
        .join('');
      return `    <li><span class="qt">${q}</span><span class="qlinks">${links}</span></li>`;
    })
    .join('\n');

  return `${head}  <ol class="qonly">\n${items}\n  </ol>\n`;
}

/* ------------------------------------------------ the interview section */

const skillGroups = [];
let interviewTotal = 0;

const ALL = JSON.parse(fs.readFileSync(path.join(dir, 'sections.json'), 'utf8'));

for (const section of ALL.interview) {
  if (KEEP_WHOLE.has(section.slug) || NOT_A_SKILL.has(section.slug)) continue;
  const file = path.join(dir, section.file);
  if (!fs.existsSync(file)) continue;
  const html = fs.readFileSync(file, 'utf8');
  const questions = [...html.matchAll(/<p class="q">([\s\S]*?)<\/p>/g)].map((m) =>
    m[1].replace(/\s+/g, ' ').trim()
  );
  if (!questions.length) continue;
  skillGroups.push({ title: section.title, questions });
  interviewTotal += questions.length;
}

const interviewHtml =
  `  <p class="lede">Every question worth being able to answer across the skills on your CV &mdash; ` +
  `${interviewTotal} of them, grouped by skill, with <b>no answers here</b>. Each one links out to ` +
  `GeeksforGeeks and to a wider search; each group links to the official documentation. Work down the ` +
  `list, answer out loud, and open a link only when you cannot.</p>\n\n` +
  skillGroups
    .map((g) =>
      group(g.title, g.questions, (q, topic) => [
        { label: 'GfG', href: gfg(q, topic) },
        { label: 'Search', href: web(q, topic) },
      ])
    )
    .join('\n');

fs.writeFileSync(path.join(dir, 'interview-questions.html'), interviewHtml);

/* ------------------------------------------------------ the DSA section */

const dsaGroups = [];
let dsaTotal = 0;

for (const section of ALL.dsa) {
  if (KEEP_WHOLE.has(section.slug)) continue;
  const file = path.join(dir, section.file);
  if (!fs.existsSync(file)) continue;
  const html = fs.readFileSync(file, 'utf8');
  const problems = [...html.matchAll(/<summary>([\s\S]*?)<\/summary>/g)]
    .map((m) => m[1].replace(/<span class="tag[^"]*">[\s\S]*?<\/span>/g, '').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  if (!problems.length) continue;
  dsaGroups.push({ title: section.title, problems });
  dsaTotal += problems.length;
}

const dsaHtml =
  `  <p class="lede">Every problem in the DSA book &mdash; ${dsaTotal} of them, grouped by pattern, with ` +
  `<b>no solutions here</b>. Each links to the problem on LeetCode and to a GeeksforGeeks explanation. ` +
  `Solve first, read second.</p>\n\n` +
  dsaGroups
    .map((g) =>
      group(g.title, g.problems, (q) => [
        { label: 'LeetCode', href: leet(q.replace(/—.*$/, '').trim()) },
        { label: 'GfG', href: gfg(q, 'dsa') },
      ])
    )
    .join('\n');

fs.writeFileSync(path.join(dir, 'dsa-questions.html'), dsaHtml);

/* ------------------------------------------------------------ manifest */

function refresh(book, file, questions) {
  const entry = manifest[book].find((s) => s.file === file);
  if (!entry) return;
  const html = fs.readFileSync(path.join(dir, file), 'utf8');
  const text = strip(html);
  entry.words = text.split(' ').length;
  entry.questions = questions;
  entry.figures = 0;
  entry.excerpt = text.slice(0, 220);
  entry.search = text.slice(0, 16000);
}

refresh('interview', 'interview-questions.html', interviewTotal);
refresh('dsa', 'dsa-questions.html', dsaTotal);
fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

console.log(
  `interview-questions.html: ${interviewTotal} questions / ${skillGroups.length} skills\n` +
    `dsa-questions.html:       ${dsaTotal} problems / ${dsaGroups.length} patterns`
);
