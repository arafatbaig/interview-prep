import Link from 'next/link';
import { BOOKS, getBookMeta, getSections, getSiteStats } from '@/lib/content';
import SectionList from '@/components/SectionList';

export default function Home() {
  const metas = BOOKS.map((b) => getBookMeta(b.key));
  const stats = getSiteStats();

  return (
    <>
      <div className="hero">
        <p className="eyebrow">Mirza Arafat Baig · full-stack engineer</p>
        <h1>Everything you need, in one place.</h1>
        <p className="sub">
          Your introduction and both projects in your own words, {stats.answered} answered questions
          across the MERN stack, PostgreSQL, Redis, TypeScript, security and system design, and every
          problem worth practising with links out to LeetCode and GeeksforGeeks. Listen to any
          answer, or hide it and test yourself.
        </p>
      </div>

      <div className="stats">
        <div className="stat">
          <span className="v">{stats.unique}</span>
          <span className="l">Questions</span>
        </div>
        <div className="stat">
          <span className="v">{stats.answered}</span>
          <span className="l">Answered</span>
        </div>
        <div className="stat">
          <span className="v">{stats.code}</span>
          <span className="l">Code examples</span>
        </div>
        <div className="stat">
          <span className="v">{Math.round(stats.words / 1000)}k</span>
          <span className="l">Words</span>
        </div>
      </div>

      <div className="bookgrid">
        {metas.map((m) => {
          const first = getSections(m.key)[0];
          return (
            <Link
              key={m.key}
              href={`/${m.key}/${first.slug}`}
              className="bookcard"
              style={
                {
                  '--c': m.key === 'dsa' ? 'var(--dsa)' : 'var(--accent)',
                  '--cbg': m.key === 'dsa' ? 'var(--dsa-bg)' : 'var(--accent-bg)',
                } as React.CSSProperties
              }
            >
              <h2>{m.title}</h2>
              <p>{m.tagline}</p>
              <div className="meta">
                <span>
                  {m.sections} {m.sections === 1 ? 'section' : 'sections'}
                </span>
                <span>
                  {m.questions} {m.questions === 1 ? 'question' : 'questions'}
                </span>
                {m.figures > 0 && <span>{m.figures} diagrams</span>}
              </div>
            </Link>
          );
        })}
      </div>

      {BOOKS.map((b) => {
        const meta = getBookMeta(b.key);
        return (
          <section key={b.key} style={{ marginTop: 44 }}>
            <h2
              style={{
                fontFamily: '"Newsreader", Georgia, serif',
                fontWeight: 600,
                fontSize: 25,
                letterSpacing: '-.012em',
                margin: '0 0 4px',
                paddingTop: 18,
                borderTop: '1px solid var(--rule)',
              }}
            >
              {meta.title}
            </h2>
            <SectionList
              book={b.key}
              sections={getSections(b.key).map((s) => ({
                slug: s.slug,
                order: s.order,
                title: s.title,
                excerpt: s.excerpt,
                questions: s.questions,
              }))}
            />
          </section>
        );
      })}

      <p className="footer">
        Read on any device — progress and completed sections are saved in this browser.
      </p>
    </>
  );
}
