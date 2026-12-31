import { MongoClient } from 'mongodb';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { defaults, migrate } from './data';
import { need } from './errors';

// با MONGODB_URI در مانگو، وگرنه در فایل (فقط روی سرور یا سیستمی که دیسک ماندگار دارد)
const uri = process.env.MONGODB_URI?.trim();

// main: اطلاعات سالن و حساب‌ها | auth: کدهای ایمیلی و شمارنده‌های محدودیت
const docs = {
  main: { file: 'data.json', fresh: () => ({ ...structuredClone(defaults), v: 0, users: [], admins: [], bookings: [], enrolls: [], notes: [] }) },
  auth: { file: 'auth.json', fresh: () => ({ v: 0, codes: {}, limits: {} }) },
};
let client;
const queues = {};
async function col(name = 'state') {
  client ??= new MongoClient(uri, { serverSelectionTimeoutMS: 8000 }).connect().catch((e) => { client = null; throw e; });
  return (await client).db('nailora').collection(name);
}
export async function load(id = 'main') {
  const doc = await read(id);
  return id === 'main' ? migrate(doc) : doc;
}
async function read(id) {
  const { file, fresh } = docs[id];
  // فقط نبودن فایل یعنی شروع از صفر؛ خطاهای دیگر نباید باعث بازنویسی داده‌ها شوند
  if (!uri) return readFile(file, 'utf8').then(JSON.parse, (e) => { if (e.code === 'ENOENT') return fresh(); throw e; });
  const c = await col();
  const found = await c.findOne({ _id: id });
  if (found) return found;
  await c.updateOne({ _id: id }, { $setOnInsert: fresh() }, { upsert: true });
  return c.findOne({ _id: id });
}
async function apply(fn, id) {
  need(uri || !process.env.VERCEL, 'تنظیمات سرور کامل نیست: روی Vercel باید MONGODB_URI تعریف شود');
  const { file } = docs[id];
  for (;;) {
    const s = await load(id);
    const out = fn(s);
    const v = s.v++;
    if (!uri) {
      // اول فایل موقت، بعد جایگزینی؛ تا هیچ‌وقت فایل نیمه‌نوشته خوانده نشود
      await writeFile(`${file}.tmp`, JSON.stringify(s), { mode: 0o600 });
      await rename(`${file}.tmp`, file);
      return out;
    }
    // اگر هم‌زمان کسی چیزی نوشته باشد، دوباره تلاش می‌شود (جلوگیری از رزرو تکراری)
    if ((await (await col()).replaceOne({ _id: id, v }, s)).matchedCount) return out;
  }
}
export function update(fn, id = 'main') {
  const run = (queues[id] || Promise.resolve()).then(() => apply(fn, id));
  queues[id] = run.catch(() => {});
  return run;
}

// ---------- تصاویر (جدا از داده اصلی، تا هر درخواست سنگین نشود) ----------
const writable = () => need(uri || !process.env.VERCEL, 'تنظیمات سرور کامل نیست: روی Vercel باید MONGODB_URI تعریف شود');
export async function saveImage(id, type, base64) {
  writable();
  if (uri) return void (await (await col('images')).insertOne({ _id: id, type, data: base64 }));
  await mkdir('uploads', { recursive: true });
  await writeFile(`uploads/${id}.json`, JSON.stringify({ type, data: base64 }));
}
export async function readImage(id) {
  if (uri) return (await col('images')).findOne({ _id: id });
  return readFile(`uploads/${id}.json`, 'utf8').then(JSON.parse, (e) => { if (e.code === 'ENOENT') return null; throw e; });
}
export async function deleteImage(id) {
  if (!id) return;
  if (uri) return void (await (await col('images')).deleteOne({ _id: id }));
  await rm(`uploads/${id}.json`, { force: true });
}
