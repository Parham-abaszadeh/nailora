import { createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { load, update } from '../../lib/store';
import { slots, upcoming, status } from '../../lib/data';

export const dynamic = 'force-dynamic';
const dev = process.env.NODE_ENV !== 'production';
const SECRET = process.env.SESSION_SECRET || (dev && 'dev-secret');
const ADMIN = process.env.ADMIN_PASSWORD || (dev && 'admin123');
const sign = (s) => createHmac('sha256', SECRET).update(s).digest('hex');
const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const hash = (p, salt = randomBytes(8).toString('hex')) => `${salt}:${scryptSync(p, salt, 32).toString('hex')}`;
const live = (x) => ['pending', 'approved'].includes(x.status);
const need = (ok, msg = 'دسترسی ندارید') => { if (!ok) throw new Error(msg); };
const note = (s, to, text) => s.notes.unshift({ id: randomUUID(), to, text, read: false });

async function who(name) {
  const [id, exp, mac] = ((await cookies()).get(name)?.value || '').split('.');
  return mac && +exp > Date.now() && same(mac, sign(`${name}.${id}.${exp}`)) ? id : null;
}
async function login(name, id) {
  const exp = Date.now() + 7 * 864e5;
  (await cookies()).set(name, `${id}.${exp}.${sign(`${name}.${id}.${exp}`)}`, { httpOnly: true, sameSite: 'lax', secure: !dev, maxAge: 7 * 86400 });
}

export async function GET() {
  const s = await load();
  const phone = await who('u');
  const admin = await who('a');
  const user = s.users.find((u) => u.phone === phone);
  const taken = {}, seats = {};
  s.bookings.filter(live).forEach((b) => { const k = `${b.day} ${b.time}`; taken[k] = (taken[k] || 0) + 1; });
  s.enrolls.filter(live).forEach((e) => { seats[e.courseId] = (seats[e.courseId] || 0) + 1; });
  const { services, courses, hours, closed, cap } = s;
  return Response.json({
    services, courses, hours, closed, cap, taken, seats,
    user: user ? { name: user.name, phone } : null,
    mine: user ? [...s.bookings, ...s.enrolls].filter((x) => x.phone === phone) : [],
    notes: user ? s.notes.filter((n) => n.to === phone) : [],
    admin: admin ? { bookings: s.bookings, enrolls: s.enrolls, notes: s.notes.filter((n) => n.to === 'admin') } : null,
  });
}

export async function POST(req) {
  try {
    need(SECRET, 'SESSION_SECRET تنظیم نشده است');
    const b = await req.json();
    const phone = await who('u');
    const admin = await who('a');
    if (b.action === 'logout') (await cookies()).delete(b.admin ? 'a' : 'u');
    else if (b.action === 'adminLogin') {
      need(ADMIN && same(sign(String(b.pass)), sign(ADMIN)), 'رمز اشتباه است');
      await login('a', 'admin');
    } else if (b.action === 'signup') {
      const name = String(b.name || '').trim().slice(0, 60);
      need(name && /^09\d{9}$/.test(b.phone) && String(b.pass).length >= 4, 'نام، موبایل معتبر و رمز حداقل ۴ رقمی وارد کنید');
      await update((s) => {
        need(!s.users.some((u) => u.phone === b.phone), 'این شماره قبلاً ثبت شده است');
        s.users.push({ name, phone: b.phone, pass: hash(String(b.pass)) });
      });
      await login('u', b.phone);
    } else if (b.action === 'login') {
      const u = (await load()).users.find((x) => x.phone === b.phone);
      need(u && same(hash(String(b.pass), u.pass.split(':')[0]), u.pass), 'شماره موبایل یا رمز عبور اشتباه است');
      await login('u', u.phone);
    } else await update((s) => {
      if (b.action === 'read') {
        const to = b.admin ? admin : phone;
        s.notes.forEach((n) => { if (n.to === to) n.read = true; });
      } else if (b.action === 'settings') {
        need(admin);
        const { services, courses, hours, closed, cap } = b;
        need([services, courses, hours, closed].every(Array.isArray) && hours.length === 7 && cap >= 1, 'اطلاعات نامعتبر است');
        Object.assign(s, { services, courses, hours, closed, cap });
      } else if (b.action === 'status') {
        const item = [...s.bookings, ...s.enrolls].find((x) => x.id === b.id);
        need(item && live(item), 'این مورد قبلاً بسته شده است');
        const own = item.phone === phone && b.status === 'canceled';
        need(own || (admin && ['approved', 'rejected'].includes(b.status)));
        item.status = b.status;
        note(s, own ? 'admin' : item.phone, `${item.title}${own ? ` (${item.name})` : ''}: ${status[b.status]}`);
      } else {
        const u = s.users.find((x) => x.phone === phone);
        need(u, 'ابتدا وارد شوید');
        let list, data;
        if (b.action === 'book') {
          const sv = s.services.find((x) => x.id === b.serviceId && x.active);
          need(sv && upcoming(30).includes(b.day) && slots(s, b.day).includes(b.time), 'این زمان در دسترس نیست');
          need(s.bookings.filter((x) => live(x) && x.day === b.day && x.time === b.time).length < s.cap, 'این زمان پر شده است');
          [list, data] = [s.bookings, { title: sv.name, price: sv.price, day: b.day, time: b.time }];
        } else {
          need(b.action === 'enroll');
          const c = s.courses.find((x) => x.id === b.courseId && x.active);
          need(c, 'دوره در دسترس نیست');
          const joined = s.enrolls.filter((x) => live(x) && x.courseId === c.id);
          need(!joined.some((x) => x.phone === phone), 'قبلاً ثبت‌نام کرده‌اید');
          need(joined.length < c.capacity, 'ظرفیت تکمیل است');
          [list, data] = [s.enrolls, { title: c.name, price: c.price, courseId: c.id }];
        }
        list.unshift({ id: randomUUID(), phone, name: u.name, status: 'pending', ...data });
        note(s, 'admin', `درخواست جدید از ${u.name}: ${data.title}`);
        note(s, phone, `${data.title}: ${status.pending}`);
      }
    });
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 400 });
  }
}
