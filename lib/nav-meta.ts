/**
 * Sidebar labels: which group each section sits in, and a short line saying
 * what is inside, so the menu can be read without opening every page.
 */
export const NAV_META: Record<string, { group?: string; blurb: string }> = {
  // Interview book
  intro: { group: 'About you', blurb: '"Tell me about yourself"' },
  project: { group: 'About you', blurb: 'Escrow payments, wallet fix, React' },
  wms: { group: 'About you', blurb: 'Warehouse system: NestJS, PostgreSQL' },
  clinicpulse: { group: 'About you', blurb: 'WhatsApp AI agent for clinics' },
  mern: { group: 'Learn', blurb: 'MERN questions in 15 steps, with SQL' },
  'must-know': { group: 'Learn', blurb: 'JavaScript and SQL you must write, with output' },
  scenarios: { group: 'Learn', blurb: 'What would you do if... (backend, DB, design)' },
  'practice-sites': { group: 'Learn', blurb: 'Free sites to practise coding' },
  java: { group: 'Java', blurb: 'Roadmap and Java questions' },
  javabank: { group: 'Java', blurb: 'Backend questions bank' },
  // DSA book
  'js-basics': { blurb: 'Start here: if, loops, functions, arrays, objects' },
  'learn-dsa': { blurb: 'From zero: one pattern at a time, with code' },
  'dsa-questions': { blurb: 'More problems for each step, easy first' },
  'coding-js': { blurb: 'Live coding tasks in JavaScript' },
  'coding-react': { blurb: 'Live coding tasks in React' },
  'coding-node': { blurb: 'Live coding tasks in Node and Express' },
};
