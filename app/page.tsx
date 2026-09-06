import Link from 'next/link';
import { BOOKS, getBookMeta, getSections } from '@/lib/content';
import SectionList from '@/components/SectionList';

export default function Home() {
  const metas = BOOKS.map((b) => getBookMeta(b.key));
  const totals = metas.reduce(
    (a, m) => ({
      sections: a.sections + m.sections,
      questions: a.questions + m.questions,
      words: a.words + m.words,
      figures: a.figures + m.figures,
    }),
    { sections: 0, questions: 0, words: 0, figures: 0 }
  );

  return (
    <>
      <div className="hero">
        <p className="eyebrow">Mirza Arafat Baig · full-stack engineer</p>
        <h1>Everything you need, in one place.</h1>
        <p className="sub">
          Two books covering your Workzaa project, the whole MERN stack, TypeScript, security, AWS
          and system design, DevOps, data structures and algorithms, and the non-technical half of
          the interview. Every answer has a definition, your own example, and a Hinglish
          explanation.
        </p>
      </div>

      <div className="stats">
        <div className="stat">
          <span className="v">{totals.sections}</span>
          <span className="l">Sections</span>
        </div>
        <div className="stat">
          <span className="v">{totals.questions}</span>
          <span className="l">Questions</span>
        </div>
        <div className="stat">
          <span className="v">{Math.round(totals.words / 1000)}k</span>
          <span className="l">Words</span>
        </div>
        <div className="stat">
          <span className="v">{totals.figures}</span>
          <span className="l">Diagrams</span>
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
                <span>{m.sections} sections</span>
                <span>{m.questions} questions</span>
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
