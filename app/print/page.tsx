import type { Metadata } from 'next';
import { SHOWN_BOOKS, getSectionHtml, getSections } from '@/lib/content';
import PrintPicker, { type PrintItem } from '@/components/PrintPicker';

export const metadata: Metadata = {
  title: 'Print / save as PDF',
  description: 'Build one printable file from whichever sections you want to carry on paper.',
};

/**
 * Calibrated against real Chrome output, not guessed: the rehearsal pack's
 * 17,798 words print as 77 A4 pages, so roughly 230 words a page once
 * code blocks, tables and the keep-together rules have taken their space.
 */
function pageCount(words: number, figures: number) {
  return Math.max(1, Math.ceil(words / 230 + figures * 0.4));
}

export default function PrintPage() {
  const books = SHOWN_BOOKS.map((b) => ({
    ...b,
    sections: getSections(b.key).map((s) => ({ ...s, html: getSectionHtml(s) })),
  }));

  const items: PrintItem[] = books.flatMap((b) =>
    b.sections.map((s) => ({
      id: `${b.key}/${s.slug}`,
      book: b.key,
      order: s.order,
      title: s.title,
      words: s.words,
      pages: pageCount(s.words, s.figures),
    }))
  );

  return (
    <>
      <PrintPicker items={items} />

      {books.map((b) =>
        b.sections.map((s) => (
          <article key={`${b.key}/${s.slug}`} data-print-id={`${b.key}/${s.slug}`} hidden>
            <header className="secheader">
              <p className="crumb">
                <span>{b.short}</span>
                <span className="sep">/</span>
                <span className="num">{s.num || `Section ${s.order}`}</span>
              </p>
              <h1>{s.title}</h1>
            </header>
            <div className="book" dangerouslySetInnerHTML={{ __html: s.html }} />
          </article>
        ))
      )}
    </>
  );
}
