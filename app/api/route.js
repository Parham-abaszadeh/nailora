import { randomUUID } from 'node:crypto';
import { load, update } from '../../lib/store';
import { slots, upcoming, status } from '../../lib/data';
import { UserError, need } from '../../lib/errors';
import { readSession, accountFor, checkOrigin } from '../../lib/security';
import { actions, accountAction } from '../../lib/accounts';

export const dynamic = 'force-dynamic';
const live = (x) => ['pending', 'approved'].includes(x.status);
const note = (s, to, text) => to && s.notes.unshift({ id: randomUUID(), to, text, read: false });
const SERVER_ERROR = 'خطای سرور (معمولاً اتصال به پایگاه داده). کمی بعد دوباره امتحان کنید';
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

// خطاهای قابل‌نمایش همان‌طور برمی‌گردند؛ بقیه فقط در لاگ سرور ثبت می‌شوند
function fail(e) {
  if (e instanceof UserError) return json({ error: e.message, ...e.extra }, 400);
  console.error(e);
  return json({ error: SERVER_ERROR }, 503);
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
  const user = accountFor(s, 'user', await readSession('user'));
  const admin = accountFor(s, 'admin', await readSession('admin'));
  const taken = {}, seats = {};
  s.bookings.filter(live).forEach((b) => { const k = `${b.day} ${b.time}`; taken[k] = (taken[k] || 0) + 1; });
  s.enrolls.filter(live).forEach((e) => { seats[e.courseId] = (seats[e.courseId] || 0) + 1; });
  const { services, courses, hours, closed, cap } = s;
  return json({
    services, courses, hours, closed, cap, taken, seats,
    // فقط فیلدهای لازم؛ رمز (حتی هش‌شده) هیچ‌وقت بیرون نمی‌رود
    user: user ? { name: user.name, email: user.email, phone: user.phone } : null,
    mine: user ? [...s.bookings, ...s.enrolls].filter((x) => x.uid === user.id) : [],
    notes: user ? s.notes.filter((n) => n.to === user.id) : [],
    admin: admin ? { me: { name: admin.name, email: admin.email }, bookings: s.bookings, enrolls: s.enrolls, notes: s.notes.filter((n) => n.to === 'admin') } : null,
  });
}

export async function POST(req) {
  try {
    checkOrigin(req);
    const text = await req.text();
    need(text.length < 200_000, 'درخواست بیش از حد بزرگ است');
    let b;
    try { b = JSON.parse(text); } catch {}
    need(b && typeof b.action === 'string', 'درخواست نامعتبر است');
    if (Object.hasOwn(actions, b.action)) await accountAction(req, b);
    else await dataAction(b);
    return json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}

async function dataAction(b) {
  const userSession = await readSession('user');
  const adminSession = await readSession('admin');
  // ناشناس‌ها اصلاً باعث نوشتن در پایگاه داده نمی‌شوند
  need(userSession || adminSession, 'ابتدا وارد شوید');
  await update((s) => {
    const user = accountFor(s, 'user', userSession);
    const admin = accountFor(s, 'admin', adminSession);
    need(user || admin, 'ابتدا وارد شوید');
    if (b.action === 'read') {
      const to = b.admin ? admin && 'admin' : user?.id;
      if (to) s.notes.forEach((n) => { if (n.to === to) n.read = true; });
    } else if (b.action === 'settings') {
      need(admin);
      const { services, courses, hours, closed, cap } = b;
      need([services, courses, hours, closed].every(Array.isArray) && hours.length === 7 && hours.every((h) => typeof h === 'string') && cap >= 1, 'اطلاعات نامعتبر است');
      Object.assign(s, { services, courses, hours, closed, cap });
    } else if (b.action === 'status') {
      const item = [...s.bookings, ...s.enrolls].find((x) => x.id === b.id);
      const own = Boolean(user && item && item.uid === user.id && b.status === 'canceled');
      need(own || (admin && ['approved', 'rejected'].includes(b.status)));
      need(item && live(item), 'این مورد قبلاً بسته شده است');
      item.status = b.status;
      note(s, own ? 'admin' : item.uid, `${item.title}${own ? ` (${item.name})` : ''}: ${status[b.status]}`);
    } else {
      need(user, 'ابتدا وارد شوید');
      let list, data;
      if (b.action === 'book') {
        const sv = s.services.find((x) => x.id === b.serviceId && x.active);
        need(sv && upcoming(30).includes(b.day) && slots(s, b.day).includes(b.time), 'این زمان در دسترس نیست');
        const same = s.bookings.filter((x) => live(x) && x.day === b.day && x.time === b.time);
        need(!same.some((x) => x.uid === user.id), 'برای این زمان قبلاً درخواست داده‌اید');
        need(same.length < s.cap, 'این زمان پر شده است');
        [list, data] = [s.bookings, { title: sv.name, price: sv.price, day: b.day, time: b.time }];
      } else {
        need(b.action === 'enroll');
        const c = s.courses.find((x) => x.id === b.courseId && x.active);
        need(c, 'دوره در دسترس نیست');
        const joined = s.enrolls.filter((x) => live(x) && x.courseId === c.id);
        need(!joined.some((x) => x.uid === user.id), 'قبلاً ثبت‌نام کرده‌اید');
        need(joined.length < c.capacity, 'ظرفیت تکمیل است');
        [list, data] = [s.enrolls, { title: c.name, price: c.price, courseId: c.id }];
      }
      list.unshift({ id: randomUUID(), uid: user.id, phone: user.phone, name: user.name, status: 'pending', ...data });
      note(s, 'admin', `درخواست جدید از ${user.name}: ${data.title}`);
      note(s, user.id, `${data.title}: ${status.pending}`);
    }
  });
}
