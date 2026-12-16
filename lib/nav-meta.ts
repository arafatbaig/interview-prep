/**
 * Sidebar labels: which group each section sits in, and a short line saying
 * what is inside, so the menu can be read without opening every page.
 */
export const NAV_META: Record<string, { group?: string; blurb: string }> = {
  // Interview book
  start: { group: 'Start', blurb: 'Quick revision, all on one page' },
  'study-focus': { group: 'How to study', blurb: 'Focus tips, daily routine, 4-week plan' },
  mern: { group: 'Learn', blurb: 'MERN questions in 15 steps, with SQL' },
  scenarios: { group: 'Learn', blurb: 'What would you do if... (backend, DB, design)' },
  mostasked: { group: 'Learn', blurb: 'Top questions, short answers' },
  'practice-sites': { group: 'Learn', blurb: 'Free sites to practise coding' },
  fde: { group: 'Upcoming interviews', blurb: 'Snowflake, maps, vague-brief stories' },
  intro: { group: 'About you', blurb: '"Tell me about yourself"' },
  project: { group: 'About you', blurb: 'Escrow payments, wallet fix, React' },
  wms: { group: 'About you', blurb: 'Warehouse system: NestJS, PostgreSQL' },
  clinicpulse: { group: 'About you', blurb: 'WhatsApp AI agent for clinics' },
  java: { group: 'Java', blurb: 'Roadmap and Java questions' },
  javabank: { group: 'Java', blurb: 'Backend questions bank' },
  // DSA book
  'dsa-questions': { blurb: 'LeetCode problems grouped by pattern' },
  'coding-js': { blurb: 'Live coding tasks in JavaScript' },
  'coding-react': { blurb: 'Live coding tasks in React' },
  'coding-node': { blurb: 'Live coding tasks in Node and Express' },
};
