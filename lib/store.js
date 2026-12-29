import { MongoClient } from 'mongodb';
import { readFile, rename, writeFile } from 'node:fs/promises';
import { defaults } from './data';
import { need } from './errors';

// با MONGODB_URI در مانگو، وگرنه در data.json (فقط روی سرور یا سیستمی که دیسک ماندگار دارد)
const uri = process.env.MONGODB_URI?.trim();
const fresh = () => ({ ...structuredClone(defaults), v: 0, users: [], bookings: [], enrolls: [], notes: [] });
let client, queue = Promise.resolve();
async function col() {
  client ??= new MongoClient(uri, { serverSelectionTimeoutMS: 8000 }).connect().catch((e) => { client = null; throw e; });
  return (await client).db('nailora').collection('state');
}
export async function load() {
  // فقط نبودن فایل یعنی شروع از صفر؛ خطاهای دیگر نباید باعث بازنویسی داده‌ها شوند
  if (!uri) return readFile('data.json', 'utf8').then(JSON.parse, (e) => { if (e.code === 'ENOENT') return fresh(); throw e; });
  const c = await col();
  const found = await c.findOne({ _id: 'main' });
  if (found) return found;
  await c.updateOne({ _id: 'main' }, { $setOnInsert: fresh() }, { upsert: true });
  return c.findOne({ _id: 'main' });
}
async function apply(fn) {
  need(uri || !process.env.VERCEL, 'تنظیمات سرور کامل نیست: روی Vercel باید MONGODB_URI تعریف شود');
  for (;;) {
    const s = await load();
    const out = fn(s);
    const v = s.v++;
    if (!uri) {
      // اول فایل موقت، بعد جایگزینی؛ تا هیچ‌وقت فایل نیمه‌نوشته خوانده نشود
      await writeFile('data.json.tmp', JSON.stringify(s));
      await rename('data.json.tmp', 'data.json');
      return out;
    }
    // اگر هم‌زمان کسی چیزی نوشته باشد، دوباره تلاش می‌شود (جلوگیری از رزرو تکراری)
    if ((await (await col()).replaceOne({ _id: 'main', v }, s)).matchedCount) return out;
  }
}
export const update = (fn) => { const run = queue.then(() => apply(fn)); queue = run.catch(() => {}); return run; };
