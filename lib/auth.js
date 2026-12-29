// فقط سمت سرور: نشست، رمز عبور و محدودیت تلاش
import { createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { cookies } from 'next/headers';
import { need } from './errors';
import { latin } from './validate';

const dev = process.env.NODE_ENV !== 'production';
const env = (key) => (process.env[key] || '').trim();
const SECRET = env('SESSION_SECRET') || (dev ? 'dev-secret' : '');
const ADMIN = latin(env('ADMIN_PASSWORD')) || (dev ? 'admin123' : '');

export const needSecret = () => need(SECRET, 'تنظیمات سرور کامل نیست: متغیر SESSION_SECRET تعریف نشده است');

const same = (a, b) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};
const hmac = (s) => createHmac('sha256', SECRET).update(s).digest('hex');
// با عوض شدن رمز مدیر، نشست‌های قبلی مدیر باطل می‌شوند
const sign = (name, id, exp) => hmac(`${name}.${id}.${exp}${name === 'a' ? `.${ADMIN}` : ''}`);

export async function who(name) {
  const [id, exp, mac] = ((await cookies()).get(name)?.value || '').split('.');
  if (!SECRET || (name === 'a' && !ADMIN)) return null;
  return mac && +exp > Date.now() && same(mac, sign(name, id, exp)) ? id : null;
}

export async function startSession(req, name, id) {
  const exp = Date.now() + 7 * 864e5;
  // کوکی Secure فقط روی https؛ وگرنه مرورگر روی http آن را دور می‌ریزد و ورود بی‌صدا شکست می‌خورد
  const proto = req.headers.get('x-forwarded-proto') || new URL(req.url).protocol.replace(':', '');
  const secure = proto.split(',')[0].trim() === 'https';
  (await cookies()).set(name, `${id}.${exp}.${sign(name, id, exp)}`, { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: 7 * 86400 });
}

export const endSession = async (name) => (await cookies()).delete(name);

export function checkAdmin(pass) {
  needSecret();
  need(ADMIN, 'تنظیمات سرور کامل نیست: متغیر ADMIN_PASSWORD تعریف نشده است');
  return same(hmac(latin(pass).trim()), hmac(ADMIN));
}

const scryptAsync = promisify(scrypt);
export const hashPass = async (pass, salt = randomBytes(16).toString('hex')) => `${salt}:${(await scryptAsync(pass, salt, 32)).toString('hex')}`;
export const checkPass = async (pass, stored) => same(await hashPass(pass, stored.split(':')[0]), stored);

// محدودیت تلاش، در حافظه‌ی همین سرور
const hits = (globalThis.nailoraHits ??= new Map());
const WINDOW = 15 * 60e3;
export const clientIp = (req) => (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local';
// هر فراخوانی یک تلاش می‌شمارد؛ خروجی تابعی است که شمارنده را صفر می‌کند
export function attempt(key, max) {
  const now = Date.now();
  if (hits.size > 5000) for (const [k, v] of hits) if (v.until < now) hits.delete(k);
  let h = hits.get(key);
  if (!h || h.until < now) hits.set(key, (h = { count: 0, until: now + WINDOW }));
  need(h.count < max, `تلاش‌های زیاد. ${Math.ceil((h.until - now) / 60e3).toLocaleString('fa-IR')} دقیقه دیگر دوباره امتحان کنید`);
  h.count++;
  return () => hits.delete(key);
}
