import type { Metadata, Viewport } from 'next';
import './globals.css';
import './book.css';
import './drawer-fix.css';
import './ui-2026.css';
import './sidebar-2026.css';
import Shell from '@/components/Shell';
import { SHOWN_BOOKS, getSections } from '@/lib/content';
import { NAV_META } from '@/lib/nav-meta';

export const metadata: Metadata = {
  title: {
    default: 'Interview Prep',
    template: '%s · Interview Prep',
  },
  description:
    'Full-stack interview preparation — project answers, JavaScript, TypeScript, React, Node, MongoDB, security, AWS and system design, plus a complete DSA book.',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'Prep' },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FAF8F3' },
    { media: '(prefers-color-scheme: dark)', color: '#1A1B1D' },
  ],
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // Every section from every book, with its own book key for the link.
  const all = SHOWN_BOOKS.flatMap((b) =>
    getSections(b.key).map((s) => ({
      slug: s.slug,
      title: s.title,
      order: s.order,
      blurb: NAV_META[s.slug]?.blurb,
      book: b.key,
    })),
  );

  // The menu is grouped by learning level, top to bottom, each with its own colour.
  const LEVELS = [
    { id: 'about', short: 'About you', accent: '#0D9488', hint: 'Practise saying these out loud', slugs: ['intro', 'project', 'wms', 'clinicpulse'] },
    { id: 'basic', short: 'Basic', accent: '#16A34A', hint: 'Start here: learn to write code', slugs: ['js-basics', 'must-know'] },
    { id: 'advanced', short: 'Advanced', accent: '#D97706', hint: 'Problem solving (DSA), step by step', slugs: ['learn-dsa', 'dsa-questions'] },
    { id: 'interview', short: 'Interview questions', accent: '#7C3AED', hint: 'What they ask in the rounds', slugs: ['mern', 'scenarios', 'coding-js', 'coding-react', 'coding-node'] },
    { id: 'resources', short: 'Resources', accent: '#64748B', hint: 'Free sites to practise', slugs: ['practice-sites'] },
    { id: 'java', short: 'Java', accent: '#DC2626', hint: 'Only for Java roles', slugs: ['java', 'javabank'] },
  ];
  const placed = new Set(LEVELS.flatMap((l) => l.slugs));
  // Anything new that isn't placed yet still shows up, under Resources.
  const extra = all.filter((s) => !placed.has(s.slug)).map((s) => s.slug);
  const nav = LEVELS.map((l) => {
    const slugs = l.id === 'resources' ? [...l.slugs, ...extra] : l.slugs;
    const sections = slugs
      .map((slug) => all.find((s) => s.slug === slug))
      .filter((s): s is (typeof all)[number] => Boolean(s))
      .map((s, i) => ({ ...s, order: i + 1 }));
    return { key: sections[0]?.book ?? 'interview', id: l.id, short: l.short, accent: l.accent, hint: l.hint, sections };
  }).filter((l) => l.sections.length);

  return (
    <html lang="en">
      <head>
        {/*
          Applies the saved theme before first paint. Without this the theme is
          set during hydration, so a reader who chose dark on a light-mode OS
          gets a full-brightness flash on every navigation.
        */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var t=localStorage.getItem('theme');" +
              "if(t){document.documentElement.setAttribute('data-theme',t);" +
              "var m=document.querySelector('meta[name=theme-color]');" +
              "if(m)m.setAttribute('content',t==='dark'?'#1A1B1D':'#FAF8F3');}var s=localStorage.getItem('read-size');if(s)document.documentElement.setAttribute('data-size',s);}catch(e){}})()",
          }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@400;500;600&family=Newsreader:opsz,wght@6..72,500;6..72,600&display=swap"
        />
      </head>
      <body>
        <Shell nav={nav}>{children}</Shell>
      </body>
    </html>
  );
}
