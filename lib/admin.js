// عملیات مدیر؛ همه ورودی‌ها اینجا پاک‌سازی و بررسی می‌شوند
import { randomUUID } from 'node:crypto';
import { load, update, saveImage, deleteImage } from './store';
import { accountFor } from './security';
import { need } from './errors';
import { latin, normalizePhone } from './validate';
import { methods, toFa } from './data';

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const text = (v, max, field, label) => { const s = str(v, max); need(s.length >= 2, `${label} را وارد کنید`, { field }); return s; };
const int = (v, min, max, field, label) => {
  const n = Number(latin(String(v ?? '')).replace(/[,٬\s]/g, ''));
  need(String(v ?? '') !== '' && Number.isInteger(n) && n >= min && n <= max, `${label} درست نیست`, { field });
  return n;
};
const handle = (v) => str(v, 100).replace(/^https?:\/\/(www\.)?(instagram\.com|t\.me)\//i, '').replace(/^@/, '').replace(/\/.*$/, '').replace(/[^A-Za-z0-9._]/g, '').slice(0, 40);

const clean = {
  services: (x) => ({
    name: text(x.name, 60, 'name', 'نام خدمت'),
    price: int(x.price, 1000, 1e9, 'price', 'قیمت'),
    minutes: int(x.minutes, 5, 600, 'minutes', 'مدت زمان'),
    desc: text(x.desc, 300, 'desc', 'توضیح خدمت'),
    active: x.active !== false,
  }),
  courses: (x) => ({
    name: text(x.name, 80, 'name', 'عنوان دوره'),
    price: int(x.price, 1000, 1e9, 'price', 'هزینه دوره'),
    sessions: int(x.sessions, 1, 200, 'sessions', 'تعداد جلسات'),
    capacity: int(x.capacity, 1, 500, 'capacity', 'ظرفیت'),
    start: text(x.start, 40, 'start', 'تاریخ شروع'),
    info: text(x.info, 500, 'info', 'توضیحات دوره'),
    active: x.active !== false,
  }),
  staff: (x) => {
    const phone = str(x.phone, 20);
    need(!phone || normalizePhone(phone), 'شماره موبایل درست نیست', { field: 'phone' });
    return {
      name: text(x.name, 60, 'name', 'نام کارمند'),
      role: text(x.role, 60, 'role', 'سمت'),
      phone: phone ? normalizePhone(phone) : '',
      days: Array.isArray(x.days) ? [0, 1, 2, 3, 4, 5, 6].filter((d) => x.days.includes(d)) : [],
      active: x.active !== false,
    };
  },
};

const SIGNATURES = { jpeg: (b) => b[0] === 0xff && b[1] === 0xd8, png: (b) => b.subarray(1, 4).toString() === 'PNG', webp: (b) => b.subarray(8, 12).toString() === 'WEBP' };
function parseImage(value) {
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+=*)$/.exec(typeof value === 'string' ? value : '');
  need(m, 'فرمت تصویر پشتیبانی نمی‌شود', { field: 'image' });
  const bytes = Buffer.from(m[2], 'base64');
  need(bytes.length <= 400_000 && SIGNATURES[m[1]](bytes), 'تصویر نامعتبر یا خیلی بزرگ است', { field: 'image' });
  return { type: `image/${m[1]}`, data: m[2] };
}

export const adminActions = ['saveItem', 'deleteItem', 'saveHours', 'saveSalon', 'addPayment', 'removePayment', 'assign'];

export async function adminAction(b, session) {
  // پیش از هر کاری (حتی ذخیره تصویر) مدیر بودن بررسی می‌شود
  const guard = (s) => need(accountFor(s, 'admin', session), 'دسترسی ندارید');
  guard(await load());
  const edit = (fn) => update((s) => { guard(s); return fn(s); });

  if (b.action === 'saveItem' || b.action === 'deleteItem') {
    need(Object.hasOwn(clean, b.kind), 'درخواست نامعتبر است');
    const hasImage = b.kind !== 'staff';
    if (b.action === 'deleteItem') {
      const old = await edit((s) => {
        const found = s[b.kind].find((x) => x.id === b.id);
        s[b.kind] = s[b.kind].filter((x) => x.id !== b.id);
        return found?.image;
      });
      return void (await deleteImage(old));
    }
    const fields = clean[b.kind](b.item || {});
    let image;
    if (hasImage && b.imageData) {
      const file = parseImage(b.imageData);
      image = randomUUID();
      await saveImage(image, file.type, file.data);
    }
    const old = await edit((s) => {
      const found = b.item.id ? s[b.kind].find((x) => x.id === b.item.id) : null;
      need(!b.item.id || found, 'این مورد دیگر وجود ندارد');
      need(found || s[b.kind].length < 100, 'تعداد موارد زیاد است');
      const previous = found?.image || '';
      const next = { ...fields, id: found?.id || randomUUID(), ...(hasImage && { image: image || (b.removeImage ? '' : previous) }) };
      if (found) Object.assign(found, next);
      else s[b.kind].push(next);
      return hasImage && next.image !== previous ? previous : '';
    });
    return void (await deleteImage(old));
  }

  if (b.action === 'saveHours') {
    need(Array.isArray(b.hours) && b.hours.length === 7 && Array.isArray(b.closed), 'اطلاعات نامعتبر است');
    const hours = b.hours.map((day) => {
      const times = str(day, 600).split(/[,،]/).map((t) => latin(t).trim()).filter(Boolean);
      need(times.every((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)), 'ساعت‌ها باید مثل ۱۰:۳۰ باشند');
      return toFa([...new Set(times)].sort().join('، '));
    });
    const closed = b.closed.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(0, 200);
    const cap = int(b.cap, 1, 20, 'cap', 'ظرفیت هم‌زمان');
    return void (await edit((s) => Object.assign(s, { hours, closed, cap })));
  }

  if (b.action === 'saveSalon') {
    const x = b.salon || {};
    const salon = {
      about: str(x.about, 1500),
      address: str(x.address, 300),
      phone: latin(str(x.phone, 30)).replace(/[^\d+\- ]/g, ''),
      instagram: handle(x.instagram),
      telegram: handle(x.telegram),
      whatsapp: x.whatsapp ? normalizePhone(x.whatsapp) : '',
    };
    need(!x.whatsapp || salon.whatsapp, 'شماره واتساپ درست نیست', { field: 'whatsapp' });
    return void (await edit((s) => { s.salon = salon; }));
  }

  if (b.action === 'addPayment') {
    const amount = int(b.amount, 1000, 1e9, 'amount', 'مبلغ');
    need(Object.hasOwn(methods, b.method), 'روش پرداخت را انتخاب کنید');
    return void (await edit((s) => {
      const item = [...s.bookings, ...s.enrolls].find((x) => x.id === b.ref);
      need(item && ['pending', 'approved'].includes(item.status), 'برای این مورد نمی‌شود پرداخت ثبت کرد');
      const paid = s.payments.filter((p) => p.ref === item.id).reduce((sum, p) => sum + p.amount, 0);
      need(paid + amount <= item.price, 'مبلغ از باقی‌مانده بیشتر است', { field: 'amount' });
      s.payments.unshift({ id: randomUUID(), ref: item.id, uid: item.uid, name: item.name, title: item.title, amount, method: b.method, at: new Date().toISOString() });
    }));
  }

  if (b.action === 'removePayment') return void (await edit((s) => { s.payments = s.payments.filter((p) => p.id !== b.id); }));

  if (b.action === 'assign') {
    return void (await edit((s) => {
      const item = s.bookings.find((x) => x.id === b.id);
      need(item && (!b.staffId || s.staff.some((p) => p.id === b.staffId)), 'مورد پیدا نشد');
      item.staffId = b.staffId || '';
    }));
  }
}
