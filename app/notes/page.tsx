import type { Metadata } from 'next';
import Notes from '@/components/Notes';
import QaNotesList from '@/components/QaNotesList';
import BackLink from '@/components/BackLink';
import { BOOKS, getSections } from '@/lib/content';

export const metadata: Metadata = {
  title: 'Notes',
  description:
    'Capture questions and notes on your phone, then collect them on your computer to fold into the book.',
};

export default function NotesPage() {
  const sections = BOOKS.flatMap((b) =>
    getSections(b.key).map((s) => ({
      value: `${b.key}/${s.slug}`,
      label: `${b.short} · ${s.title}`,
    }))
  );

  return (
    <>
      <BackLink />

      <div className="secheader">
        <p className="crumb">
          <span style={{ color: 'var(--accent)' }}>Notes</span>
        </p>
        <h1>Capture now, sort later</h1>
        <p className="secmeta">
          <span>Saved in this browser</span>
          <span>Export to move between devices</span>
        </p>
      </div>

      <QaNotesList />

      <Notes sections={sections} />
    </>
  );
}
