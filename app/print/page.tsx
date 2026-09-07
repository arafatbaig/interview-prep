import type { Metadata } from 'next';
import { BOOKS, getSectionHtml, getSections } from '@/lib/content';
import PrintPicker, { type PrintItem } from '@/components/PrintPicker';

export const metadata: Metadata = {
  title: 'Print / save as PDF',
  description: 'Build one printable file from whichever sections you want to carry on paper.',
};

/** A4 at the print stylesheet's 10.5pt holds roughly this much prose. */
function pageCount(words: number, figures: number) {
  return Math.max(1, Math.ceil(words / 420 + figures * 0.35));
}

export default function PrintPage() {
  const books = BOOKS.map((b) => ({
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
