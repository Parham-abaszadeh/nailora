export const money = (n) => Number(n || 0).toLocaleString('fa-IR') + ' تومان';
export const status = { pending: 'در انتظار تأیید', approved: 'تأیید شده', rejected: 'رد شده', canceled: 'لغو شده' };
export const weekdays = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'];
const fmt = new Intl.DateTimeFormat('fa-IR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const date = (key) => new Date(key + 'T12:00:00Z');
export const label = (key) => fmt.format(date(key));
export function upcoming(n) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran' }).format(new Date());
  return Array.from({ length: n }, (_, i) => new Date(+date(today) + (i + 1) * 864e5).toISOString().slice(0, 10));
}
export const slots = (cfg, day) =>
  cfg.closed.includes(day) ? [] : cfg.hours[date(day).getUTCDay()].split(/[,،]/).map((s) => s.trim()).filter(Boolean);

export const toFa = (v) => String(v).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
export const methods = { cash: 'نقدی', card: 'کارت‌خوان', transfer: 'کارت به کارت' };

// ---------- تقویم شمسی ----------
const jalali = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', { year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'Asia/Tehran' });
const monthName = new Intl.DateTimeFormat('fa-IR', { month: 'long', timeZone: 'Asia/Tehran' });
const parts = (d) => Object.fromEntries(jalali.formatToParts(d).map((p) => [p.type, parseInt(p.value, 10)]));
const asDate = (v) => (typeof v === 'string' && v.length === 10 ? date(v) : new Date(v));
export const monthOf = (v) => { if (!v) return ''; const p = parts(asDate(v)); return `${p.year}-${p.month}`; };
export function lastMonths(n, now = new Date()) {
  // از وسط ماه جاری ۳۰ روز ۳۰ روز عقب می‌رویم تا هر ماه دقیقاً یک بار بیاید
  const mid = +now - (parts(now).day - 15) * 864e5;
  return Array.from({ length: n }, (_, i) => { const d = new Date(mid - (n - 1 - i) * 30.4 * 864e5); return { key: monthOf(d), name: monthName.format(d) }; });
}
export const faDate = (v) => (v ? asDate(v).toLocaleDateString('fa-IR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Tehran' }) : '—');

// سایت خالی شروع می‌شود؛ خدمات، دوره‌ها و ساعت کاری را مدیر ثبت می‌کند
export const salonDefaults = { about: '', address: '', phone: '', instagram: '', whatsapp: '', telegram: '' };
export const defaults = { schema: 2, cap: 1, closed: [], hours: Array(7).fill(''), services: [], courses: [], staff: [], payments: [], salon: salonDefaults };

// پاک کردن داده‌های نمایشی نسخه قبل، فقط اگر مدیر آن‌ها را تغییر نداده باشد
const DEMO = ['s1|خدمات ژلیش|450000', 's2|خدمات مراقبتی|550000', 's3|طراحی ناخن|380000', 's4|مانیکور و پدیکور|620000', 'c1|مسترکلاس صفر تا صد کاشت و ژل|8500000', 'c2|مانیکور روسی و لمینت|4200000'];
const DEMO_HOURS = '۱۰:۰۰، ۱۱:۳۰، ۱۴:۰۰، ۱۵:۳۰، ۱۷:۰۰، ۱۸:۳۰';
export function migrate(s) {
  s.staff ??= []; s.payments ??= []; s.admins ??= []; s.salon = { ...salonDefaults, ...s.salon };
  if (s.schema === 2) return s;
  const real = (x) => !DEMO.includes(`${x.id}|${x.name}|${x.price}`);
  s.services = s.services.filter(real);
  s.courses = s.courses.filter(real);
  if (s.hours.every((h, i) => h === (i === 5 ? '' : DEMO_HOURS))) s.hours = Array(7).fill('');
  s.schema = 2;
  return s;
}
