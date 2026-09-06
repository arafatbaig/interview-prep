'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { readDone } from '@/lib/progress';

type Item = {
  slug: string;
  order: number;
  title: string;
  excerpt: string;
  questions: number;
};

export default function SectionList({ book, sections }: { book: string; sections: Item[] }) {
  const [done, setDone] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setDone(readDone());
  }, []);

  return (
    <div className="seclist">
      {sections.map((s) => {
        const key = `${book}/${s.slug}`;
        return (
          <Link
            key={s.slug}
            href={`/${book}/${s.slug}`}
            className={`secrow${done[key] ? ' done' : ''}`}
          >
            <span className="n">{String(s.order).padStart(2, '0')}</span>
            <span>
              <span className="t">{s.title}</span>
              <span className="x" style={{ display: 'block' }}>
                {s.excerpt.slice(0, 110)}…
              </span>
            </span>
            <span className="q">{s.questions > 0 ? `${s.questions} Q` : ''}</span>
          </Link>
        );
      })}
    </div>
  );
}
