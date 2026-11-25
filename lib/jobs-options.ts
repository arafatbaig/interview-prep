// Dropdown choices for the Job Tracker. Shared by the page and the API,
// so the API only ever stores values the page can show.

export const DAILY_TARGET = 10;

export const SOURCES = [
  'Naukri',
  'LinkedIn',
  'Indeed',
  'Instahyre',
  'Foundit',
  'Wellfound',
  'Company website',
  'Referral',
  'Email',
  'WhatsApp',
  'Other',
];

export const REACH = [
  'Applied',
  'Applied + messaged HR',
  'Messaged HR only',
  'Referral',
  'Cold email',
  'Recruiter contacted me',
];

export const RESUMES = [
  'Main MERN',
  'Tailored to JD',
  'Java',
  'Frontend',
  'Other',
];

// Order matters: this is the pipeline, left to right.
export const STATUSES = [
  'Applied',
  'Viewed',
  'HR call',
  'Interview',
  'Offer',
  'Rejected',
  'No response',
];

// Statuses that mean the company replied (used for "calls" and response rate).
export const RESPONDED = new Set(['HR call', 'Interview', 'Offer']);
