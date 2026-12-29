import { MongoClient } from 'mongodb';
import { readFile, writeFile } from 'node:fs/promises';
import { defaults } from './data';

// با MONGODB_URI در مانگو، وگرنه (فقط برای توسعه) در data.json
const uri = process.env.MONGODB_URI;
const fresh = () => ({ ...structuredClone(defaults), v: 0, users: [], bookings: [], enrolls: [], notes: [] });
let client, queue = Promise.resolve();
async function col() {
  client ??= new MongoClient(uri).connect().catch((e) => { client = null; throw e; });
  return (await client).db('nailora').collection('state');
}
export async function load() {
  if (!uri) return readFile('data.json', 'utf8').then(JSON.parse, fresh);
  const c = await col();
  await c.updateOne({ _id: 'main' }, { $setOnInsert: fresh() }, { upsert: true });
  return c.findOne({ _id: 'main' });
}
async function apply(fn) {
  for (;;) {
    const s = await load();
    const out = fn(s);
    const v = s.v++;
    if (!uri) { await writeFile('data.json', JSON.stringify(s)); return out; }
    // اگر هم‌زمان کسی چیزی نوشته باشد، دوباره تلاش می‌شود (جلوگیری از رزرو تکراری)
    if ((await (await col()).replaceOne({ _id: 'main', v }, s)).matchedCount) return out;
  }
}
export const update = (fn) => { const run = queue.then(() => apply(fn)); queue = run.catch(() => {}); return run; };
