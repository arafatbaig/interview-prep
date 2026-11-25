'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DAILY_TARGET,
  REACH,
  RESPONDED,
  RESUMES,
  SOURCES,
  STATUSES,
} from '@/lib/jobs-options';

type Job = {
  _id: string;
  date: string;
  company: string;
  role: string;
  source: string;
  reach: string;
  resume: string;
  status: string;
  location: string;
  salary: string;
  link: string;
  followUp: string;
  notes: string;
  createdAt: number;
  updatedAt: number;
};

type Draft = Omit<Job, '_id' | 'createdAt' | 'updatedAt'>;

const PIN_KEY = 'tracker-pin';
const CLOSED = new Set(['Offer', 'Rejected']);

// ---------------------------------------------------------------- dates (local time)

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (s: string, n: number) => {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
};
const weekStart = (s: string) => {
  const d = parse(s);
  const back = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - back);
  return ymd(d);
};
const nice = (s: string) =>
  s ? parse(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '';
const dayName = (s: string) => parse(s).toLocaleDateString('en-IN', { weekday: 'short' });

const emptyDraft = (today: string, last?: Partial<Draft>): Draft => ({
  date: today,
  company: '',
  role: '',
  source: last?.source ?? 'Naukri',
  reach: last?.reach ?? 'Applied',
  resume: last?.resume ?? 'Main MERN',
  status: 'Applied',
  location: '',
  salary: '',
  link: '',
  followUp: '',
  notes: '',
});

const statusClass = (s: string) => 'jt-badge jt-s-' + s.toLowerCase().replace(/[^a-z]+/g, '-');

// ---------------------------------------------------------------- component

export default function JobTracker() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [dbError, setDbError] = useState('');
  const [today, setToday] = useState('');

  // Kept in a ref so an action queued behind the PIN prompt sees the new PIN.
  const pinRef = useRef('');
  const setPin = (p: string) => { pinRef.current = p; };
  const [askPin, setAskPin] = useState<null | (() => void)>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft(''));
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [q, setQ] = useState('');
  const [fStatus, setFStatus] = useState('');
  const [fSource, setFSource] = useState('');
  const [fRange, setFRange] = useState<'all' | 'today' | 'week' | 'month'>('all');

  const [toast, setToast] = useState('');
  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(''), 2400);
  };

  // ---------------------------------------------------------------- load

  const load = useCallback(async () => {
    try {
      const r = await fetch('/api/jobs', { cache: 'no-store' });
      const data = await r.json();
      if (!r.ok || !data.ok) throw new Error(data.error || `HTTP ${r.status}`);
      setJobs(data.jobs);
      setState('ok');
      setDbError('');
    } catch (e) {
      setState('error');
      setDbError(e instanceof Error ? e.message : 'Could not reach the database');
    }
  }, []);

  useEffect(() => {
    const t = ymd(new Date());
    setToday(t);
    setDraft(emptyDraft(t));
    try {
      setPin(localStorage.getItem(PIN_KEY) ?? '');
    } catch {}
    load();
  }, [load]);

  // ---------------------------------------------------------------- PIN

  // Runs `action` once a PIN is known; asks for it first if needed.
  const withPin = (action: () => void) => {
    if (pinRef.current) action();
    else {
      setPinInput('');
      setPinError('');
      setAskPin(() => action);
    }
  };

  const submitPin = async (e: React.FormEvent) => {
    e.preventDefault();
    const p = pinInput.trim();
    if (!p) return;
    const r = await fetch('/api/jobs', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-tracker-pin': p },
      body: JSON.stringify({ pinCheck: true }),
    });
    if (r.ok) {
      setPin(p);
      try {
        localStorage.setItem(PIN_KEY, p);
      } catch {}
      const next = askPin;
      setAskPin(null);
      next?.();
    } else {
      const d = await r.json().catch(() => ({}));
      setPinError(d.error || 'Wrong PIN');
    }
  };

  // Calls the API with the PIN. If the PIN is rejected, forgets it and asks again.
  const api = async (method: string, url: string, body?: unknown) => {
    const r = await fetch(url, {
      method,
      headers: { 'content-type': 'application/json', 'x-tracker-pin': pinRef.current },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await r.json().catch(() => ({}));
    if (r.status === 401) {
      setPin('');
      try {
        localStorage.removeItem(PIN_KEY);
      } catch {}
      throw new Error('PIN expired or wrong. Enter it again.');
    }
    if (!r.ok) throw new Error(data.error || `HTTP ${r.status}`);
    return data;
  };

  // ---------------------------------------------------------------- add / edit / delete

  const openAdd = () =>
    withPin(() => {
      setEditing(null);
      setDraft((d) => emptyDraft(today, d));
      setFormError('');
      setFormOpen(true);
    });

  const openEdit = (j: Job) =>
    withPin(() => {
      setEditing(j._id);
      const { _id, createdAt, updatedAt, ...rest } = j;
      void _id; void createdAt; void updatedAt;
      setDraft(rest);
      setFormError('');
      setFormOpen(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

  const save = async (e: React.FormEvent, again = false) => {
    e.preventDefault();
    if (!draft.company.trim() || !draft.role.trim()) {
      setFormError('Company and role are required.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      if (editing) {
        const { job } = await api('PUT', `/api/jobs?id=${editing}`, draft);
        setJobs((js) => js.map((x) => (x._id === editing ? job : x)));
        flash('Updated');
        setFormOpen(false);
        setEditing(null);
      } else {
        const { job } = await api('POST', '/api/jobs', draft);
        setJobs((js) => [job, ...js]);
        const n = jobs.filter((x) => x.date === today).length + (job.date === today ? 1 : 0);
        flash(n >= DAILY_TARGET ? `Saved. ${n}/${DAILY_TARGET} today, target hit!` : `Saved. ${n}/${DAILY_TARGET} today`);
        setDraft((d) => emptyDraft(today, d)); // keep source, reach and resume for the next one
        if (!again) setFormOpen(false);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const setStatus = (j: Job, status: string) =>
    withPin(async () => {
      try {
        const { job } = await api('PUT', `/api/jobs?id=${j._id}`, { status });
        setJobs((js) => js.map((x) => (x._id === j._id ? job : x)));
        flash(`${j.company}: ${status}`);
      } catch (err) {
        flash(err instanceof Error ? err.message : 'Update failed');
      }
    });

  const clearFollowUp = (j: Job) =>
    withPin(async () => {
      try {
        const { job } = await api('PUT', `/api/jobs?id=${j._id}`, { followUp: '' });
        setJobs((js) => js.map((x) => (x._id === j._id ? job : x)));
        flash('Follow-up done');
      } catch (err) {
        flash(err instanceof Error ? err.message : 'Update failed');
      }
    });

  const remove = (j: Job) =>
    withPin(async () => {
      if (!confirm(`Delete ${j.company} (${j.role})?`)) return;
      try {
        await api('DELETE', `/api/jobs?id=${j._id}`);
        setJobs((js) => js.filter((x) => x._id !== j._id));
        flash('Deleted');
      } catch (err) {
        flash(err instanceof Error ? err.message : 'Delete failed');
      }
    });

  // ---------------------------------------------------------------- numbers

  const stats = useMemo(() => {
    if (!today) return null;
    const perDay = new Map<string, number>();
    for (const j of jobs) perDay.set(j.date, (perDay.get(j.date) ?? 0) + 1);
    const count = (d: string) => perDay.get(d) ?? 0;

    const todayN = count(today);
    const ws = weekStart(today);
    let weekN = 0;
    let weekDaysHit = 0;
    let weekDaysSoFar = 0;
    for (let i = 0; i < 7; i++) {
      const d = addDays(ws, i);
      if (d > today) break;
      weekDaysSoFar++;
      weekN += count(d);
      if (count(d) >= DAILY_TARGET) weekDaysHit++;
    }

    // Streak of days at or above target, ending today (or yesterday if today isn't done yet).
    let streak = 0;
    let d = todayN >= DAILY_TARGET ? today : addDays(today, -1);
    while (count(d) >= DAILY_TARGET) {
      streak++;
      d = addDays(d, -1);
    }

    const days = Array.from({ length: 14 }, (_, i) => {
      const day = addDays(today, i - 13);
      return { day, n: count(day) };
    });
    const maxBar = Math.max(DAILY_TARGET + 2, ...days.map((x) => x.n));

    const replied = jobs.filter((j) => RESPONDED.has(j.status)).length;
    const pipeline = STATUSES.map((s) => ({ s, n: jobs.filter((j) => j.status === s).length }));

    const breakdown = (key: 'source' | 'resume' | 'reach') => {
      const m = new Map<string, { n: number; r: number }>();
      for (const j of jobs) {
        const v = m.get(j[key]) ?? { n: 0, r: 0 };
        v.n++;
        if (RESPONDED.has(j.status)) v.r++;
        m.set(j[key], v);
      }
      return [...m.entries()].map(([k, v]) => ({ k, ...v })).sort((a, b) => b.n - a.n);
    };

    const followUps = jobs
      .filter((j) => j.followUp && j.followUp <= today && !CLOSED.has(j.status))
      .sort((a, b) => a.followUp.localeCompare(b.followUp));

    return {
      todayN, weekN, weekDaysHit, weekDaysSoFar, streak, days, maxBar,
      replied, pipeline, followUps,
      bySource: breakdown('source'),
      byResume: breakdown('resume'),
      byReach: breakdown('reach'),
    };
  }, [jobs, today]);

  const visible = useMemo(() => {
    const s = q.trim().toLowerCase();
    const from =
      fRange === 'today' ? today
      : fRange === 'week' ? weekStart(today)
      : fRange === 'month' ? today.slice(0, 8) + '01'
      : '';
    return jobs.filter(
      (j) =>
        (!s || `${j.company} ${j.role} ${j.location} ${j.notes}`.toLowerCase().includes(s)) &&
        (!fStatus || j.status === fStatus) &&
        (!fSource || j.source === fSource) &&
        (!from || j.date >= from),
    );
  }, [jobs, q, fStatus, fSource, fRange, today]);

  const exportCsv = () => {
    const cols: (keyof Job)[] = ['date', 'company', 'role', 'source', 'reach', 'resume', 'status', 'location', 'salary', 'link', 'followUp', 'notes'];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [cols.join(','), ...jobs.map((j) => cols.map((c) => esc(j[c])).join(','))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `job-applications-${today}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  // ---------------------------------------------------------------- render

  const set = (k: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setDraft((d) => ({ ...d, [k]: e.target.value }));

  const left = stats ? Math.max(0, DAILY_TARGET - stats.todayN) : DAILY_TARGET;
  const hit = stats ? stats.todayN >= DAILY_TARGET : false;
  const pct = stats ? Math.min(100, Math.round((stats.todayN / DAILY_TARGET) * 100)) : 0;

  return (
    <div className="jt">
      {/* connection status */}
      <p className={`jt-conn ${state}`}>
        <span className="dot" />
        {state === 'loading' && 'Connecting to the database…'}
        {state === 'ok' && 'Connected to database'}
        {state === 'error' && `Not connected: ${dbError}`}
        {state === 'error' && (
          <button className="jt-link" onClick={load}>Try again</button>
        )}
      </p>

      {/* today + quick numbers */}
      <section className="jt-stats">
        <div className={`jt-card jt-today${hit ? ' hit' : ''}`}>
          <span className="jt-lab">Today</span>
          <span className="jt-big">
            {stats?.todayN ?? 0}<small> / {DAILY_TARGET}</small>
          </span>
          <span className="jt-bar"><span style={{ width: `${pct}%` }} /></span>
          <span className="jt-sub">{hit ? 'Target hit. Great work.' : `${left} more to hit today's target`}</span>
        </div>
        <div className="jt-card">
          <span className="jt-lab">This week</span>
          <span className="jt-big">{stats?.weekN ?? 0}<small> / {DAILY_TARGET * 7}</small></span>
          <span className="jt-sub">
            Target hit on {stats?.weekDaysHit ?? 0} of {stats?.weekDaysSoFar ?? 0} days so far
          </span>
        </div>
        <div className="jt-card">
          <span className="jt-lab">Streak</span>
          <span className="jt-big">{stats?.streak ?? 0}<small> {stats?.streak === 1 ? 'day' : 'days'}</small></span>
          <span className="jt-sub">Days in a row at {DAILY_TARGET}+</span>
        </div>
        <div className="jt-card">
          <span className="jt-lab">Calls</span>
          <span className="jt-big">{stats?.replied ?? 0}<small> / {jobs.length}</small></span>
          <span className="jt-sub">
            {jobs.length ? `${Math.round(((stats?.replied ?? 0) / jobs.length) * 100)}% got an HR call or more` : 'No applications yet'}
          </span>
        </div>
      </section>

      {/* add button + form */}
      <div className="jt-actions">
        {!formOpen && (
          <button className="jt-btn primary" onClick={openAdd}>+ Add application</button>
        )}
        <button className="jt-btn" onClick={exportCsv} disabled={!jobs.length}>Download CSV</button>
      </div>

      {formOpen && (
        <form className="jt-card jt-form" onSubmit={(e) => save(e)}>
          <h3>{editing ? 'Edit application' : 'Add application'}</h3>
          <div className="jt-grid">
            <label>Company *<input value={draft.company} onChange={set('company')} placeholder="e.g. Parsh Technologies" autoFocus /></label>
            <label>Role *<input value={draft.role} onChange={set('role')} placeholder="e.g. MERN Stack Developer" /></label>
            <label>Date applied<input type="date" value={draft.date} onChange={set('date')} /></label>
            <label>Where<select value={draft.source} onChange={set('source')}>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select></label>
            <label>How I reached out<select value={draft.reach} onChange={set('reach')}>{REACH.map((s) => <option key={s}>{s}</option>)}</select></label>
            <label>Resume used<select value={draft.resume} onChange={set('resume')}>{RESUMES.map((s) => <option key={s}>{s}</option>)}</select></label>
            <label>Status<select value={draft.status} onChange={set('status')}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
            <label>Follow up on<input type="date" value={draft.followUp} onChange={set('followUp')} /></label>
            <label>Location<input value={draft.location} onChange={set('location')} placeholder="Mumbai, Remote…" /></label>
            <label>Salary<input value={draft.salary} onChange={set('salary')} placeholder="e.g. 6 to 8 LPA" /></label>
            <label className="wide">Job link<input value={draft.link} onChange={set('link')} placeholder="https://…" /></label>
            <label className="wide">Notes<textarea value={draft.notes} onChange={set('notes')} rows={2} placeholder="HR name, what they asked, next step…" /></label>
          </div>
          {formError && <p className="jt-err">{formError}</p>}
          <div className="jt-actions">
            <button className="jt-btn primary" type="submit" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Save'}</button>
            {!editing && (
              <button className="jt-btn" type="button" disabled={saving} onClick={(e) => save(e, true)}>Save and add another</button>
            )}
            <button className="jt-btn ghost" type="button" onClick={() => { setFormOpen(false); setEditing(null); }}>Cancel</button>
          </div>
        </form>
      )}

      {/* follow-ups due */}
      {stats && stats.followUps.length > 0 && (
        <section className="jt-card jt-follow">
          <h3>Follow up today ({stats.followUps.length})</h3>
          <ul>
            {stats.followUps.map((j) => (
              <li key={j._id}>
                <span><b>{j.company}</b> · {j.role} <span className="jt-muted">({j.followUp < today ? `was due ${nice(j.followUp)}` : 'today'})</span></span>
                <button className="jt-link" onClick={() => clearFollowUp(j)}>Done</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* last 14 days */}
      {stats && (
        <section className="jt-card">
          <h3>Last 14 days</h3>
          <div className="jt-chart" role="img" aria-label={`Applications per day for the last 14 days, target ${DAILY_TARGET}`}>
            <span className="jt-target" style={{ bottom: `${(DAILY_TARGET / stats.maxBar) * 100}%` }}>
              <span>target {DAILY_TARGET}</span>
            </span>
            {stats.days.map(({ day, n }) => (
              <div key={day} className={`jt-col${day === today ? ' today' : ''}`} title={`${nice(day)}: ${n}`}>
                <span className="jt-n">{n || ''}</span>
                <span className={`jt-fill${n >= DAILY_TARGET ? ' hit' : ''}`} style={{ height: `${(n / stats.maxBar) * 100}%` }} />
                <span className="jt-day">{dayName(day).slice(0, 2)}<br />{parse(day).getDate()}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* pipeline */}
      {stats && jobs.length > 0 && (
        <section className="jt-card">
          <h3>Pipeline</h3>
          <div className="jt-pipe">
            {stats.pipeline.map(({ s, n }) => (
              <button
                key={s}
                className={`${statusClass(s)}${fStatus === s ? ' on' : ''}`}
                onClick={() => setFStatus(fStatus === s ? '' : s)}
                aria-pressed={fStatus === s}
              >
                {s} <b>{n}</b>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* what works */}
      {stats && jobs.length > 0 && (
        <section className="jt-three">
          {([
            ['Where you applied', stats.bySource],
            ['Resume used', stats.byResume],
            ['How you reached out', stats.byReach],
          ] as const).map(([title, rows]) => (
            <div className="jt-card" key={title}>
              <h3>{title}</h3>
              <table className="jt-mini">
                <thead><tr><th></th><th>Sent</th><th>Calls</th><th>Rate</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.k}>
                      <td>{r.k}</td>
                      <td>{r.n}</td>
                      <td>{r.r}</td>
                      <td>{Math.round((r.r / r.n) * 100)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </section>
      )}

      {/* all applications */}
      <section className="jt-card">
        <h3>Applications <span className="jt-muted">({visible.length}{visible.length !== jobs.length ? ` of ${jobs.length}` : ''})</span></h3>
        <div className="jt-filters">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search company, role, notes…" />
          <select value={fRange} onChange={(e) => setFRange(e.target.value as typeof fRange)}>
            <option value="all">All dates</option>
            <option value="today">Today</option>
            <option value="week">This week</option>
            <option value="month">This month</option>
          </select>
          <select value={fStatus} onChange={(e) => setFStatus(e.target.value)}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
          <select value={fSource} onChange={(e) => setFSource(e.target.value)}>
            <option value="">All sources</option>
            {SOURCES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>

        {visible.length === 0 ? (
          <p className="jt-empty">
            {jobs.length === 0
              ? state === 'ok'
                ? 'No applications yet. Click "Add application" after you apply to your first job.'
                : ' '
              : 'Nothing matches these filters.'}
          </p>
        ) : (
          <div className="jt-tablewrap">
            <table className="jt-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Company and role</th>
                  <th>Where</th>
                  <th>Reached out</th>
                  <th>Resume</th>
                  <th>Status</th>
                  <th>Follow up</th>
                  <th aria-label="Actions"></th>
                </tr>
              </thead>
              <tbody>
                {visible.map((j) => (
                  <tr key={j._id}>
                    <td className="jt-nowrap">{nice(j.date)}</td>
                    <td>
                      <b>{j.link ? <a href={j.link} target="_blank" rel="noreferrer">{j.company}</a> : j.company}</b>
                      <span className="jt-role">{j.role}{j.location ? ` · ${j.location}` : ''}{j.salary ? ` · ${j.salary}` : ''}</span>
                      {j.notes && <span className="jt-note">{j.notes}</span>}
                    </td>
                    <td>{j.source}</td>
                    <td>{j.reach}</td>
                    <td>{j.resume}</td>
                    <td>
                      <select
                        className={statusClass(j.status)}
                        value={j.status}
                        onChange={(e) => setStatus(j, e.target.value)}
                        aria-label={`Status for ${j.company}`}
                      >
                        {STATUSES.map((s) => <option key={s}>{s}</option>)}
                      </select>
                    </td>
                    <td className="jt-nowrap">{j.followUp ? nice(j.followUp) : <span className="jt-muted">none</span>}</td>
                    <td className="jt-nowrap">
                      <button className="jt-link" onClick={() => openEdit(j)}>Edit</button>
                      <button className="jt-link danger" onClick={() => remove(j)}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* PIN prompt */}
      {askPin && (
        <div className="jt-modal" role="dialog" aria-modal="true" aria-labelledby="jt-pin-title">
          <form className="jt-card" onSubmit={submitPin}>
            <h3 id="jt-pin-title">Enter your tracker PIN</h3>
            <p className="jt-muted">Asked once on this device. It is the TRACKER_PIN you set in Vercel.</p>
            <input
              type="password"
              inputMode="numeric"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              autoFocus
              aria-label="PIN"
            />
            {pinError && <p className="jt-err">{pinError}</p>}
            <div className="jt-actions">
              <button className="jt-btn primary" type="submit">Unlock</button>
              <button className="jt-btn ghost" type="button" onClick={() => setAskPin(null)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {toast && <div className="jt-toast" role="status">{toast}</div>}
    </div>
  );
}
