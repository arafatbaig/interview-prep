// Job Tracker API. Reading is open; adding, editing and deleting need the PIN.
//   GET    /api/jobs            list every application
//   POST   /api/jobs            add one
//   PUT    /api/jobs?id=...     update one (send only the fields that change)
//   DELETE /api/jobs?id=...     delete one
import { ObjectId } from 'mongodb';
import { jobsCollection, type Job } from '@/lib/db';
import { REACH, RESUMES, SOURCES, STATUSES } from '@/lib/jobs-options';
import { checkPin } from './auth';

export const dynamic = 'force-dynamic';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const pick = (v: unknown, list: string[], fallback: string) =>
  typeof v === 'string' && list.includes(v) ? v : fallback;

// Turns whatever the browser sent into a clean job. With `partial`, only the
// fields that were sent are returned, so an update can't blank out the rest.
function clean(body: Record<string, unknown>, partial: boolean): Partial<Job> | string {
  const out: Partial<Job> = {};
  const has = (k: string) => !partial || k in body;

  if (has('date')) {
    const d = text(body.date, 10);
    if (!DATE.test(d)) return 'Date must be YYYY-MM-DD';
    out.date = d;
  }
  if (has('company')) {
    out.company = text(body.company, 120);
    if (!out.company) return 'Company is required';
  }
  if (has('role')) {
    out.role = text(body.role, 120);
    if (!out.role) return 'Role is required';
  }
  if (has('source')) out.source = pick(body.source, SOURCES, 'Other');
  if (has('reach')) out.reach = pick(body.reach, REACH, 'Applied');
  if (has('resume')) out.resume = pick(body.resume, RESUMES, 'Main MERN');
  if (has('status')) out.status = pick(body.status, STATUSES, 'Applied');
  if (has('location')) out.location = text(body.location, 80);
  if (has('salary')) out.salary = text(body.salary, 60);
  if (has('link')) {
    const l = text(body.link, 500);
    out.link = /^https?:\/\//i.test(l) ? l : '';
  }
  if (has('followUp')) {
    const f = text(body.followUp, 10);
    out.followUp = DATE.test(f) ? f : '';
  }
  if (has('notes')) out.notes = text(body.notes, 1000);
  return out;
}

const fail = (e: unknown) =>
  Response.json(
    { ok: false, error: e instanceof Error ? e.message : 'Database error' },
    { status: 500 },
  );

async function readBody(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const b = await req.json();
    return b && typeof b === 'object' && !Array.isArray(b) ? b : null;
  } catch {
    return null;
  }
}

function idFrom(req: Request): ObjectId | null {
  const id = new URL(req.url).searchParams.get('id') ?? '';
  return ObjectId.isValid(id) ? new ObjectId(id) : null;
}

export async function GET() {
  try {
    const col = await jobsCollection();
    const rows = await col.find({}).sort({ date: -1, createdAt: -1 }).limit(5000).toArray();
    const jobs = rows.map((r) => ({ ...r, _id: String(r._id) }));
    return Response.json({ ok: true, jobs });
  } catch (e) {
    return fail(e);
  }
}

export async function POST(req: Request) {
  const denied = await checkPin(req);
  if (denied) return denied;

  const body = await readBody(req);
  if (!body) return Response.json({ error: 'Send the job as JSON' }, { status: 400 });

  // A PIN check with no job in it, used by the page to confirm the PIN.
  if (body.pinCheck === true) return Response.json({ ok: true });

  const job = clean(body, false);
  if (typeof job === 'string') return Response.json({ error: job }, { status: 400 });

  try {
    const now = Date.now();
    const doc = { ...(job as Job), createdAt: now, updatedAt: now };
    const col = await jobsCollection();
    const r = await col.insertOne(doc as Job);
    return Response.json({ ok: true, job: { ...doc, _id: String(r.insertedId) } }, { status: 201 });
  } catch (e) {
    return fail(e);
  }
}

export async function PUT(req: Request) {
  const denied = await checkPin(req);
  if (denied) return denied;

  const id = idFrom(req);
  if (!id) return Response.json({ error: 'Missing or bad id' }, { status: 400 });
  const body = await readBody(req);
  if (!body) return Response.json({ error: 'Send the changes as JSON' }, { status: 400 });

  const changes = clean(body, true);
  if (typeof changes === 'string') return Response.json({ error: changes }, { status: 400 });

  try {
    const col = await jobsCollection();
    const r = await col.findOneAndUpdate(
      { _id: id } as never,
      { $set: { ...changes, updatedAt: Date.now() } },
      { returnDocument: 'after' },
    );
    if (!r) return Response.json({ error: 'Not found' }, { status: 404 });
    return Response.json({ ok: true, job: { ...r, _id: String(r._id) } });
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(req: Request) {
  const denied = await checkPin(req);
  if (denied) return denied;

  const id = idFrom(req);
  if (!id) return Response.json({ error: 'Missing or bad id' }, { status: 400 });

  try {
    const col = await jobsCollection();
    const r = await col.deleteOne({ _id: id } as never);
    if (!r.deletedCount) return Response.json({ error: 'Not found' }, { status: 404 });
    return Response.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
