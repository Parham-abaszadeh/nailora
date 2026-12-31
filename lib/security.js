// فقط سمت سرور: نشست، رمز عبور، کدهای ایمیلی و محدودیت تلاش
import { createHmac, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { cookies } from 'next/headers';
import { update } from './store';
import { need, UserError } from './errors';
import { latin } from './validate';

const dev = process.env.NODE_ENV !== 'production';
const env = (key) => (process.env[key] || '').trim();
const SECRET = env('SESSION_SECRET') || (dev ? 'dev-secret-only-for-local' : '');
const secretOk = dev || SECRET.length >= 16;
const ADMIN_CODE = latin(env('ADMIN_SIGNUP_CODE')) || (dev ? 'admin123' : '');
const ADMIN_EMAILS = env('ADMIN_EMAILS').toLowerCase().split(/[,\s]+/).filter(Boolean);

export const needSecret = () => need(secretOk, 'تنظیمات سرور کامل نیست: SESSION_SECRET تعریف نشده یا کوتاه‌تر از ۱۶ کاراکتر است');

const same = (a, b) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};
const hmac = (s) => createHmac('sha256', SECRET).update(s).digest('hex');

// ---------- درخواست ----------
// روی Vercel این هدر را خود Vercel پر می‌کند
export const clientIp = (req) => (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local';
// درخواست تغییر فقط از خود سایت پذیرفته می‌شود (CSRF)
export function checkOrigin(req) {
  const origin = req.headers.get('origin');
  if (!origin) return;
  const host = (req.headers.get('x-forwarded-host') || req.headers.get('host') || '').split(',')[0].trim();
  need(URL.canParse(origin) && new URL(origin).host === host, 'درخواست نامعتبر است');
}

// ---------- مدیر ----------
export const adminAllowed = (email) => !ADMIN_EMAILS.length || ADMIN_EMAILS.includes(email);
export function checkAdminCode(value) {
  need(ADMIN_CODE, 'تنظیمات سرور کامل نیست: ADMIN_SIGNUP_CODE تعریف نشده است');
  need(same(hmac(latin(value).trim()), hmac(ADMIN_CODE)), 'کد ثبت‌نام مدیر اشتباه است', { field: 'adminCode' });
}

// ---------- نشست ----------
const SESSIONS = { user: { cookie: 'u', days: 7 }, admin: { cookie: 'a', days: 1 } };
const sign = (role, id, exp, ver) => hmac(`session:${role}.${id}.${exp}.${ver}`);

export async function readSession(role) {
  const [id, exp, ver, mac] = ((await cookies()).get(SESSIONS[role].cookie)?.value || '').split('.');
  if (!secretOk || !mac || !(+exp > Date.now()) || !same(mac, sign(role, id, exp, ver))) return null;
  return { id, ver: +ver };
}
// حسابی که نشستِ معتبر دارد؛ با تغییر رمز، ver عوض و نشست‌های قبلی باطل می‌شوند
export function accountFor(state, role, session) {
  if (!session) return null;
  const list = (role === 'admin' ? state.admins : state.users) || [];
  const found = list.find((x) => x.id === session.id && x.ver === session.ver);
  return found && (role !== 'admin' || adminAllowed(found.email)) ? found : null;
}
export async function startSession(req, role, account) {
  const { cookie, days } = SESSIONS[role];
  const exp = Date.now() + days * 864e5;
  // کوکی Secure فقط روی https؛ وگرنه مرورگر روی http آن را دور می‌ریزد
  const proto = req.headers.get('x-forwarded-proto') || new URL(req.url).protocol.replace(':', '');
  const secure = proto.split(',')[0].trim() === 'https';
  (await cookies()).set(cookie, `${account.id}.${exp}.${account.ver}.${sign(role, account.id, exp, account.ver)}`, { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: days * 86400 });
}
export const endSession = async (role) => (await cookies()).delete(SESSIONS[role].cookie);

// ---------- رمز عبور (scrypt) ----------
const scryptAsync = promisify(scrypt);
const derive = async (password, salt) => (await scryptAsync(password, salt, 32, { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 })).toString('hex');
export async function hashPass(password) {
  const salt = randomBytes(16).toString('hex');
  return `scrypt$${salt}$${await derive(password, salt)}`;
}
// برای حسابی که وجود ندارد هم همان محاسبه انجام می‌شود تا از زمان پاسخ چیزی فهمیده نشود
let dummy;
export async function checkPass(password, stored) {
  dummy ??= hashPass(randomBytes(16).toString('hex'));
  const [, salt, hash] = (stored || (await dummy)).split('$');
  return same(await derive(password, salt), hash) && Boolean(stored);
}

// ---------- محدودیت تلاش (در پایگاه داده، مشترک بین همه نمونه‌های سرور) ----------
export const MINUTE = 60e3, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
const key = (name) => hmac(`key:${name}`);
const fa = (n) => Math.max(1, n).toLocaleString('fa-IR');
const tooMany = (ms) => new UserError(`تلاش‌های زیاد. ${fa(Math.ceil(ms / MINUTE))} دقیقه دیگر دوباره امتحان کنید`);

function prune(a) {
  const now = Date.now();
  for (const [k, v] of Object.entries(a.limits)) if (v.until < now) delete a.limits[k];
  for (const [k, v] of Object.entries(a.codes)) if (v.exp < now) delete a.codes[k];
}
// قواعد: [نام، سقف، بازه]. اگر یکی پر باشد هیچ‌کدام شمرده نمی‌شود
function spend(a, rules) {
  const now = Date.now();
  const found = rules.map(([name, max, window = 15 * MINUTE]) => {
    const k = key(name);
    return { k, max, h: a.limits[k] || { count: 0, until: now + window } };
  });
  const full = found.find(({ h, max }) => h.count >= max);
  if (full) return full.h.until - now;
  for (const { k, h } of found) a.limits[k] = { ...h, count: h.count + 1 };
  return 0;
}
export async function limit(...rules) {
  const wait = await update((a) => { prune(a); return spend(a, rules); }, 'auth');
  if (wait) throw tooMany(wait);
}
export const forget = (...names) => update((a) => { for (const n of names) delete a.limits[key(n)]; }, 'auth');

// ---------- کد ۶ رقمی ----------
export const CODE_LIFE = 5 * MINUTE;
const RESEND_AFTER = MINUTE, MAX_TRIES = 5;

// کد خام فقط ایمیل می‌شود؛ در پایگاه داده فقط HMAC آن می‌ماند
export async function issueCode(name, rules) {
  const code = String(randomInt(1e6)).padStart(6, '0');
  const k = key(name);
  const result = await update((a) => {
    prune(a);
    const old = a.codes[k];
    const left = old ? old.sentAt + RESEND_AFTER - Date.now() : 0;
    if (left > 0) return { cooldown: left, life: old.exp - Date.now() };
    const wait = spend(a, rules);
    if (wait) return { wait };
    a.codes[k] = { hash: hmac(`code:${name}:${code}`), sentAt: Date.now(), exp: Date.now() + CODE_LIFE, tries: 0 };
    return {};
  }, 'auth');
  if (result.cooldown) throw new UserError(`کد قبلاً فرستاده شده. ${fa(Math.ceil(result.cooldown / 1000))} ثانیه دیگر می‌توانید دوباره درخواست دهید`, { code: 'cooldown', expiresIn: result.life, resendIn: result.cooldown });
  if (result.wait) throw tooMany(result.wait);
  return { code, expiresIn: CODE_LIFE, resendIn: RESEND_AFTER };
}
export const dropCode = (name) => update((a) => { delete a.codes[key(name)]; }, 'auth');

// هر کد یک‌بارمصرف است و بعد از چند اشتباه باطل می‌شود
export async function useCode(name, code) {
  const k = key(name);
  const result = await update((a) => {
    prune(a);
    const c = a.codes[k];
    if (!c) return { gone: true };
    if (same(c.hash, hmac(`code:${name}:${code}`))) { delete a.codes[k]; return { ok: true }; }
    c.tries++;
    if (c.tries >= MAX_TRIES) { delete a.codes[k]; return { gone: true }; }
    return { left: MAX_TRIES - c.tries };
  }, 'auth');
  need(!result.gone, 'کد منقضی یا باطل شده است؛ کد جدید بگیرید', { field: 'code' });
  need(result.ok, `کد اشتباه است (${fa(result.left || 0)} تلاش دیگر)`, { field: 'code' });
}
