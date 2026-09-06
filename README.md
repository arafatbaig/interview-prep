# Interview Prep

A static Next.js site holding two books:

- **The Complete Interview Book** — 15 sections: the Workzaa project, JavaScript, TypeScript,
  React, CSS &amp; accessibility, Redux/GraphQL/Next/WebSockets, Node &amp; Express, MongoDB,
  security &amp; HTTP, AWS &amp; system design, design patterns &amp; SOLID, Docker/Git/Linux/CI-CD,
  coding rounds &amp; testing, and interview day.
- **The DSA Book** — 20 sections: complexity, JavaScript traps, data structures, and every
  pattern that gets asked, with 52 worked problems and a four-week plan.

201 questions, ~41,000 words, 11 inline SVG diagrams.

## Features

- One route per section — fast on mobile data
- Full-text search across every section (`Cmd/Ctrl + K`)
- Light/dark theme, remembered
- Mark sections done — saved in the browser
- Installable as a home-screen app (PWA manifest)

## Run locally

```bash
npm install
npm run dev      # http://localhost:3000
```

## Deploy to Vercel

1. Push this folder to a GitHub repository.
2. On [vercel.com](https://vercel.com) → **Add New → Project** → import the repo.
3. Framework preset: **Next.js**. Everything else is default. Click **Deploy**.

No environment variables and no build configuration are required.

## Updating the content

Section HTML lives in `content/`, with `content/manifest.json` describing the sections.
After editing, regenerate the search index:

```bash
node -e "const fs=require('fs');const m=JSON.parse(fs.readFileSync('content/manifest.json','utf8'));const s={interview:'Interview',dsa:'DSA'};const o=[];for(const b of ['interview','dsa'])for(const x of m[b])o.push({book:b,bookShort:s[b],slug:x.slug,title:x.title,order:x.order,text:x.search});fs.writeFileSync('public/search-index.json',JSON.stringify(o))"
```

## Structure

```
app/
  layout.tsx          shell + fonts + metadata
  page.tsx            home — stats, book cards, section lists
  globals.css         site chrome
  book.css            long-form styling, scoped to .book
  interview/[slug]/   15 statically generated sections
  dsa/[slug]/         20 statically generated sections
components/           Shell, Search, SectionList, DoneToggle
content/              section HTML + manifest
lib/                  content loader, progress storage
```
