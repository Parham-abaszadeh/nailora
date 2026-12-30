// قوانین ورودی‌ها؛ هم در مرورگر و هم در سرور استفاده می‌شود
export const MIN_PASS = { user: 8, admin: 10 };

// ارقام فارسی و عربی را به انگلیسی تبدیل می‌کند
export const latin = (s) => (typeof s === 'string' ? s.replace(/[۰-۹٠-٩]/g, (d) => d.charCodeAt(0) & 15) : '');
const marks = /[\u200c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;

// 0912… ، 912… ، +98912… ، 0098912… (با فاصله یا خط تیره) همه می‌شوند 0912…
export function normalizePhone(value) {
  const p = latin(value)
    .replace(marks, '')
    .replace(/[\s\-().]/g, '')
    .replace(/^(\+98|0098|98)0?(?=9\d{9}$)/, '0')
    .replace(/^(?=9\d{9}$)/, '0');
  return /^09\d{9}$/.test(p) ? p : '';
}

export function normalizeEmail(value) {
  const e = latin(value).replace(marks, '').trim().toLowerCase();
  return e.length <= 254 && /^[a-z0-9._%+-]{1,64}@([a-z0-9-]+\.)+[a-z]{2,}$/.test(e) ? e : '';
}

export const cleanName = (value) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, 60) : '');

const bad = (field, message) => ({ field, message });
const COMMON = ['password1', 'password123', 'passw0rd', 'qwerty123', 'abc12345', 'abcd1234', '1q2w3e4r', '1qaz2wsx', 'admin123', 'admin12345', 'iloveyou1', 'a1234567', 'aa123456', '123456789a', 'nailora123'];

export const checkEmail = ({ email }) => (normalizeEmail(email) ? null : bad('email', 'ایمیل معتبر وارد کنید (مثل name@gmail.com)'));

// مرحله اول ثبت‌نام
export function checkProfile(role, { name, phone, email }) {
  const n = cleanName(name);
  if (n.length < 2 || !/\p{L}/u.test(n)) return bad('name', 'نام و نام خانوادگی را وارد کنید');
  if (role === 'user' && !normalizePhone(phone)) return bad('phone', 'شماره موبایل معتبر وارد کنید (مثل ۰۹۱۲۳۴۵۶۷۸۹)');
  return checkEmail({ email });
}

export function checkNewPassword(role, { password, email = '', phone = '' }) {
  if (password.length < MIN_PASS[role]) return bad('password', `رمز عبور باید حداقل ${MIN_PASS[role].toLocaleString('fa-IR')} کاراکتر باشد`);
  if (password.length > 128) return bad('password', 'رمز عبور خیلی طولانی است');
  if (!/\p{L}/u.test(password) || !/\d/.test(password)) return bad('password', 'رمز عبور باید هم حرف و هم عدد داشته باشد');
  const low = password.toLowerCase();
  const name = email.split('@')[0];
  if (COMMON.includes(low) || (name.length >= 5 && low.includes(name)) || (phone && low.includes(phone.slice(1)))) {
    return bad('password', 'این رمز قابل حدس است؛ رمز دیگری انتخاب کنید');
  }
  return null;
}

export const checkCode = ({ code }) => (/^\d{6}$/.test(code) ? null : bad('code', 'کد ۶ رقمی ایمیل‌شده را وارد کنید'));
