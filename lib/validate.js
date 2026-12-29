// قوانین ثبت‌نام؛ هم در مرورگر و هم در سرور استفاده می‌شود
export const MIN_PASS = 6;

// ارقام فارسی و عربی را به انگلیسی تبدیل می‌کند
export const latin = (s) => (typeof s === 'string' ? s.replace(/[۰-۹٠-٩]/g, (d) => d.charCodeAt(0) & 15) : '');

// 0912… ، 912… ، +98912… ، 0098912… (با فاصله یا خط تیره) همه می‌شوند 0912…
export function normalizePhone(value) {
  const p = latin(value)
    .replace(/[\s\-().\u200c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/^(\+98|0098|98)0?(?=9\d{9}$)/, '0')
    .replace(/^(?=9\d{9}$)/, '0');
  return /^09\d{9}$/.test(p) ? p : '';
}

export const cleanName = (value) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, 60) : '');

const bad = (field, message) => ({ field, message });

export function checkLogin({ phone, pass }) {
  if (!normalizePhone(phone)) return bad('phone', 'شماره موبایل معتبر وارد کنید (مثل ۰۹۱۲۳۴۵۶۷۸۹)');
  if (!pass) return bad('pass', 'رمز عبور را وارد کنید');
  return null;
}

export function checkSignup({ name, phone, pass }) {
  const n = cleanName(name);
  if (n.length < 2 || !/\p{L}/u.test(n)) return bad('name', 'نام و نام خانوادگی را وارد کنید');
  const login = checkLogin({ phone, pass });
  if (login) return login;
  if (pass.length < MIN_PASS || pass.length > 100) return bad('pass', 'رمز عبور باید حداقل ۶ کاراکتر باشد');
  return null;
}
