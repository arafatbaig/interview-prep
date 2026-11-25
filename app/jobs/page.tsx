import type { Metadata } from 'next';
import BackLink from '@/components/BackLink';
import JobTracker from '@/components/JobTracker';
import { DAILY_TARGET } from '@/lib/jobs-options';
import './jobs.css';

export const metadata: Metadata = {
  title: 'Job tracker',
  description: 'Track every job application, the daily target, and which sources and resumes get calls.',
};

export default function JobsPage() {
  return (
    <>
      <BackLink />

      <div className="secheader">
        <p className="crumb">
          <span style={{ color: 'var(--accent)' }}>Job tracker</span>
        </p>
        <h1>Applications</h1>
        <p className="secmeta">
          <span>Target: {DAILY_TARGET} a day</span>
          <span>Saved in MongoDB Atlas</span>
          <span>Works on phone and laptop</span>
        </p>
      </div>

      <JobTracker />
    </>
  );
}
