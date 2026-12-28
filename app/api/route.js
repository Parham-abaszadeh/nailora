import { cookies } from 'next/headers';
import { randomInt } from 'node:crypto';
import { ObjectId } from 'mongodb';
import { getDb } from '../../lib/db';
import { hash, verify, same, setSession, getSession } from '../../lib/auth';
import { notify } from '../../lib/push';
import { services, courses, times } from '../../lib/data';

const json = (data, status = 200) => Response.json(data, { status });
const fail = (error, status = 400) => json({ error }, status);
const latin = (s) => String(s ?? '').replace(/[۰-۹٠-٩]/g, (d) => d.charCodeAt(0) & 15).trim();
const newest = (col, query = {}) => col.find(query).sort({ _id: -1 }).limit(200).toArray();
const format = new Intl.DateTimeFormat('fa-IR', { weekday: 'long', day: 'numeric', month: 'long' });
const duplicate = { signup: 'این شماره قبلاً ثبت شده است', 'admin-signup': 'این ایمیل قبلاً ثبت شده است', book: 'این ساعت همین الان رزرو شد', enroll: 'قبلاً در این دوره ثبت‌نام کرده‌اید' };

export async function GET(req) {
  try {
    const db = await getDb();
    const bookings = db.collection('bookings'), enrolls = db.collection('courses');
    if (new URL(req.url).searchParams.has('admin')) {
      const admin = await getSession('admin');
      if (!admin) return json({ admin: null });
      return json({ admin, bookings: await newest(bookings), courses: await newest(enrolls) });
    }
    const phone = await getSession('user');
    const user = phone ? await db.collection('users').findOne({ phone }, { projection: { _id: 0, name: 1, phone: 1 } }) : null;
    const taken = (await bookings.find({}, { projection: { slot: 1 } }).toArray()).map((b) => b.slot);
    return json({ user, taken, bookings: user ? await newest(bookings, { phone }) : [], courses: user ? await newest(enrolls, { phone }) : [] });
  } catch (e) {
    console.error(e);
    return fail('خطا در ارتباط با دیتابیس', 500);
  }
}

export async function POST(req) {
  let b = {};
  try {
    b = await req.json();
    const db = await getDb();
    const col = (name) => db.collection(name);
    const pass = latin(b.pass);

    if (b.action === 'signup') {
      const name = String(b.name ?? '').trim(), phone = latin(b.phone);
      if (!name || !/^09\d{9}$/.test(phone) || pass.length < 4) return fail('نام، شماره موبایل معتبر و رمز حداقل ۴ رقمی وارد کنید');
      await col('users').insertOne({ name, phone, pass: hash(pass) });
      await setSession('user', phone);
    } else if (b.action === 'login') {
      const user = await col('users').findOne({ phone: latin(b.phone) });
      if (!user || !verify(pass, user.pass)) return fail('شماره موبایل یا رمز عبور اشتباه است', 401);
      await setSession('user', user.phone);
    } else if (b.action === 'admin-signup') {
      const email = latin(b.email).toLowerCase(), code = process.env.ADMIN_SIGNUP_CODE;
      if (!code || !same(String(b.code ?? ''), code)) return fail('کد دعوت مدیر درست نیست', 403);
      if (!email.includes('@') || pass.length < 8) return fail('ایمیل معتبر و رمز حداقل ۸ کاراکتری وارد کنید');
      await col('admins').insertOne({ email, pass: hash(pass) });
      await setSession('admin', email);
    } else if (b.action === 'admin-login') {
      const admin = await col('admins').findOne({ email: latin(b.email).toLowerCase() });
      if (!admin || !verify(pass, admin.pass)) return fail('ایمیل یا رمز عبور اشتباه است', 401);
      await setSession('admin', admin.email);
    } else if (b.action === 'logout' || b.action === 'admin-logout') {
      const owner = b.action === 'logout' && (await getSession('user'));
      if (owner && b.endpoint) await col('subs').deleteOne({ _id: String(b.endpoint), phone: owner });
      (await cookies()).delete(b.action === 'logout' ? 'user' : 'admin');
    } else if (b.action === 'approve' || b.action === 'remove') {
      if (!(await getSession('admin'))) return fail('دوباره وارد پنل شوید', 401);
      if (!['bookings', 'courses'].includes(b.kind) || !ObjectId.isValid(String(b.id))) return fail('درخواست نامعتبر');
      const filter = { _id: new ObjectId(String(b.id)) };
      if (b.action === 'remove') await col(b.kind).deleteOne(filter);
      else {
        const item = await col(b.kind).findOneAndUpdate({ ...filter, status: 'pending' }, { $set: { status: 'approved' } }, { returnDocument: 'after' });
        if (!item) return fail('این مورد قبلاً تأیید یا حذف شده است', 409);
        const sent = await notify(db, item.phone, b.kind === 'bookings' ? 'نوبت شما تأیید شد' : 'ثبت‌نام شما تأیید شد', `${item.title} · ${item.info}`);
        return json({ sent });
      }
    } else {
      const phone = await getSession('user');
      const user = phone && (await col('users').findOne({ phone }));
      if (!user) return fail('ابتدا وارد حساب شوید', 401);
      const base = { phone, name: user.name, status: 'pending' };
      if (b.action === 'subscribe') {
        const { endpoint, keys } = b.sub ?? {};
        if (!String(endpoint).startsWith('https://') || !keys?.p256dh || !keys?.auth) return fail('درخواست نامعتبر');
        const value = { endpoint: String(endpoint), keys: { p256dh: String(keys.p256dh), auth: String(keys.auth) } };
        await col('subs').updateOne({ _id: value.endpoint }, { $set: { phone, sub: value } }, { upsert: true });
        return json({ ok: true });
      }
      if (b.action === 'book') {
        const service = services[Number(b.service)], day = new Date(String(b.day)), gap = day - Date.now();
        if (!service || !times.includes(b.time) || day.toDateString() !== b.day || day.getDay() === 5 || !(gap > -864e5 && gap < 12 * 864e5)) return fail('زمان یا خدمت نامعتبر است');
        const code = 'NA-' + randomInt(1000, 10000);
        await col('bookings').insertOne({ ...base, code, title: service[0], info: `${format.format(day)} – ${b.time}`, slot: `${b.day} ${b.time}` });
        return json({ code });
      }
      const course = b.action === 'enroll' && courses[Number(b.course)];
      if (!course) return fail('درخواست نامعتبر');
      await col('courses').insertOne({ ...base, title: course[0], info: course[1] });
    }
    return json({ ok: true });
  } catch (e) {
    if (e.code === 11000) return fail(duplicate[b.action], 409);
    console.error(e);
    return fail('خطای سرور', 500);
  }
}
