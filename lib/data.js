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

const t = '۱۰:۰۰، ۱۱:۳۰، ۱۴:۰۰، ۱۵:۳۰، ۱۷:۰۰، ۱۸:۳۰';
const sv = (id, name, minutes, price) => ({ id, name, minutes, price, active: true });
export const defaults = {
  cap: 1, closed: [], hours: [t, t, t, t, t, '', t],
  services: [sv('s1', 'خدمات ژلیش', 60, 450000), sv('s2', 'خدمات مراقبتی', 60, 550000), sv('s3', 'طراحی ناخن', 45, 380000), sv('s4', 'مانیکور و پدیکور', 75, 620000)],
  courses: [
    { id: 'c1', name: 'مسترکلاس صفر تا صد کاشت و ژل', sessions: 12, capacity: 10, price: 8500000, start: '', info: 'عملی + مدرک معتبر', active: true },
    { id: 'c2', name: 'مانیکور روسی و لمینت', sessions: 4, capacity: 8, price: 4200000, start: '', info: 'فشرده عملی', active: true },
  ],
};
