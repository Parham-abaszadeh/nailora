import { randomUUID } from 'node:crypto';
import { load, update } from '../../lib/store';
import { slots, upcoming, status } from '../../lib/data';
import { UserError, need } from '../../lib/errors';
import { latin, normalizePhone, cleanName, checkLogin, checkSignup } from '../../lib/validate';
import { who, startSession, endSession, needSecret, checkAdmin, hashPass, checkPass, attempt, clientIp } from '../../lib/auth';

export const dynamic = 'force-dynamic';
const live = (x) => ['pending', 'approved'].includes(x.status);
const note = (s, to, text) => s.notes.unshift({ id: randomUUID(), to, text, read: false });
const SERVER_ERROR = 'خطای سرور (معمولاً اتصال به پایگاه داده). کمی بعد دوباره امتحان کنید';

// خطاهای قابل‌نمایش همان‌طور برمی‌گردند؛ بقیه فقط در لاگ سرور ثبت می‌شوند
function fail(e) {
  if (e instanceof UserError) return Response.json({ error: e.message, ...e.extra }, { status: 400 });
  console.error(e);
  return Response.json({ error: SERVER_ERROR }, { status: 503 });
}

export async function GET() {
  try {
    return await state();
  } catch (e) {
    return fail(e);
  }
}

async function state() {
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
    const b = await req.json().catch(() => null);
    need(b && typeof b.action === 'string', 'درخواست نامعتبر است');
    const phone = await who('u');
    const admin = await who('a');
    const ip = clientIp(req);
    if (b.action === 'logout') await endSession(b.admin ? 'a' : 'u');
    else if (b.action === 'adminLogin') {
      const reset = attempt(`admin:${ip}`, 8);
      need(checkAdmin(b.pass), 'رمز اشتباه است');
      reset();
      await startSession(req, 'a', 'admin');
    } else if (b.action === 'signup') {
      needSecret();
      const data = { name: cleanName(b.name), phone: normalizePhone(b.phone), pass: latin(b.pass) };
      const bad = checkSignup(data);
      need(!bad, bad?.message, { field: bad?.field });
      // سقف بالا، چون کاربران اینترنت موبایل ممکن است IP مشترک داشته باشند
      attempt(`signup:${ip}`, 20);
      const pass = await hashPass(data.pass);
      await update((s) => {
        need(!s.users.some((u) => u.phone === data.phone), 'این شماره قبلاً ثبت‌نام کرده است', { code: 'exists', field: 'phone' });
        s.users.push({ name: data.name, phone: data.phone, pass });
      });
      await startSession(req, 'u', data.phone);
    } else if (b.action === 'login') {
      needSecret();
      const data = { phone: normalizePhone(b.phone), pass: latin(b.pass) };
      const bad = checkLogin(data);
      need(!bad, bad?.message, { field: bad?.field });
      const reset = attempt(`login:${ip}:${data.phone}`, 8);
      const resetPhone = attempt(`login:${data.phone}`, 30);
      const u = (await load()).users.find((x) => x.phone === data.phone);
      need(u && (await checkPass(data.pass, u.pass)), 'شماره موبایل یا رمز عبور اشتباه است');
      reset();
      resetPhone();
      await startSession(req, 'u', u.phone);
    } else await update((s) => {
      if (b.action === 'read') {
        const to = b.admin ? admin : phone;
        s.notes.forEach((n) => { if (n.to === to) n.read = true; });
      } else if (b.action === 'settings') {
        need(admin);
        const { services, courses, hours, closed, cap } = b;
        need([services, courses, hours, closed].every(Array.isArray) && hours.length === 7 && hours.every((h) => typeof h === 'string') && cap >= 1, 'اطلاعات نامعتبر است');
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
          const same = s.bookings.filter((x) => live(x) && x.day === b.day && x.time === b.time);
          need(!same.some((x) => x.phone === phone), 'برای این زمان قبلاً درخواست داده‌اید');
          need(same.length < s.cap, 'این زمان پر شده است');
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
    return fail(e);
  }
}
