import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  BOOKS,
  getSection,
  getSectionHtml,
  getSections,
  getNeighbours,
} from '@/lib/content';
import DoneToggle from '@/components/DoneToggle';
import BackLink from '@/components/BackLink';
import ChecklistHydrator from '@/components/ChecklistHydrator';
import Enhance from '@/components/Enhance';
import TopicNav from '@/components/TopicNav';
import Practice from '@/components/Practice';
import QaNotesHydrator from '@/components/QaNotes';

const BOOK = 'interview' as const;

export function generateStaticParams() {
  return getSections(BOOK).map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const section = getSection(BOOK, slug);
  if (!section) return {};
  return { title: section.title, description: section.excerpt };
}

export default async function SectionPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const section = getSection(BOOK, slug);
  if (!section) notFound();

  const html = getSectionHtml(section);
  const { prev, next } = getNeighbours(BOOK, slug);
  const book = BOOKS.find((b) => b.key === BOOK)!;

  return (
    <article>
      <BackLink />

      <header className="secheader">
        <p className="crumb">
          <Link href="/">Home</Link>
          <span className="sep">/</span>
          <span style={{ color: book.accent }}>{book.short}</span>
          <span className="sep">/</span>
          <span className="num">{section.num || `Section ${section.order}`}</span>
        </p>
        <h1>{section.title}</h1>
        <p className="secmeta">
          <span>{section.words.toLocaleString()} words</span>
          {section.questions > 0 && <span>{section.questions} questions</span>}
          {section.figures > 0 && <span>{section.figures} diagrams</span>}
          <span>~{Math.max(1, Math.round(section.words / 210))} min read</span>
        </p>
      </header>

      <div className="sectiontools">
        <TopicNav />
        <Practice id={`interview/${slug}`} />
      </div>

      <div className="book" dangerouslySetInnerHTML={{ __html: html }} />
      <ChecklistHydrator sectionId={`${BOOK}/${slug}`} />
      <QaNotesHydrator page={`interview/${slug}`} />

      <DoneToggle id={`${BOOK}/${slug}`} />

      <nav className="pager">
        {prev ? (
          <Link href={`/${BOOK}/${prev.slug}`}>
            <span className="dir">← Previous</span>
            <span className="ttl">{prev.title}</span>
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link href={`/${BOOK}/${next.slug}`} className="next">
            <span className="dir">Next →</span>
            <span className="ttl">{next.title}</span>
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </article>
  );
}
