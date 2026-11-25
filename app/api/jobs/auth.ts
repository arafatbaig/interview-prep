import { timingSafeEqual } from 'node:crypto';

// Small brake on PIN guessing: after 8 wrong tries from one IP, refuse for 10 minutes.
// Kept in memory, so it resets when the server restarts. Enough for a personal tool.
const fails = new Map<string, { n: number; until: number }>();

function ip(req: Request) {
  return req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
}

export async function checkPin(req: Request): Promise<Response | null> {
  const expected = process.env.TRACKER_PIN;
  if (!expected) return Response.json({ error: 'TRACKER_PIN is not set on the server' }, { status: 500 });

  const who = ip(req);
  const f = fails.get(who);
  if (f && f.until > Date.now()) {
    return Response.json({ error: 'Too many wrong PINs. Try again in 10 minutes.' }, { status: 429 });
  }

  const given = req.headers.get('x-tracker-pin') ?? '';
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length === b.length && timingSafeEqual(a, b)) {
    fails.delete(who);
    return null; // PIN is right
  }

  const n = (f?.n ?? 0) + 1;
  fails.set(who, { n, until: n >= 8 ? Date.now() + 10 * 60_000 : 0 });
  await new Promise((r) => setTimeout(r, 400));
  return Response.json({ error: 'Wrong PIN' }, { status: 401 });
}
