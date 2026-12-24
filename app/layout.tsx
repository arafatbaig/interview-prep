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
  const books = SHOWN_BOOKS.map((b) => ({
    key: b.key,
    short: b.short,
    accent: b.accent,
    sections: getSections(b.key).map((s) => ({
      slug: s.slug,
      title: s.title,
      order: s.order,
      group: NAV_META[s.slug]?.group,
      blurb: NAV_META[s.slug]?.blurb,
    })),
  }));

  // Java pages live in the interview book but are shown last, below DSA.
  const isJava = (s: { group?: string }) => s.group === 'Java';
  const interview = books.find((b) => b.key === 'interview');
  const java = interview
    ? { ...interview, id: 'java', short: 'Java', sections: interview.sections.filter(isJava).map((s) => ({ ...s, group: undefined })) }
    : null;
  const nav = [
    ...books.map((b) => (b.key === 'interview' ? { ...b, sections: b.sections.filter((s) => !isJava(s)) } : b)),
    ...(java && java.sections.length ? [java] : []),
  ];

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
