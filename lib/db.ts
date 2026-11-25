// MongoDB connection for the Job Tracker. One client is reused across requests
// (and across hot reloads in dev), so we don't open a new connection every time.
import { MongoClient, type Collection } from 'mongodb';
import dns from 'node:dns';

// Some home ISPs refuse the DNS lookup that mongodb+srv:// links need, which
// shows up as "querySrv ECONNREFUSED". On a laptop, ask public DNS instead.
// Vercel's DNS works fine, so this only runs in development.
if (process.env.NODE_ENV === 'development') {
  try {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
    dns.promises.setServers(['8.8.8.8', '1.1.1.1']); // the MongoDB driver uses this one
  } catch {}
}

export type Job = {
  _id?: string;
  date: string; // YYYY-MM-DD, the day you applied
  company: string;
  role: string;
  source: string; // Naukri, LinkedIn, ...
  reach: string; // how you reached out
  resume: string; // which resume you sent
  status: string; // Applied, HR call, Interview, ...
  location: string;
  salary: string;
  link: string;
  followUp: string; // YYYY-MM-DD or ''
  notes: string;
  createdAt: number;
  updatedAt: number;
};

const g = globalThis as unknown as { _jobsClient?: Promise<MongoClient> };

export async function jobsCollection(): Promise<Collection<Job>> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not set');
  if (!g._jobsClient) {
    g._jobsClient = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 })
      .connect()
      .catch((e) => {
        g._jobsClient = undefined; // let the next request try again
        throw e;
      });
  }
  const client = await g._jobsClient;
  return client.db('prep').collection<Job>('jobs');
}
