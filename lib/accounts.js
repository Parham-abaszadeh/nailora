// ثبت‌نام، ورود و فراموشی رمز برای مشتری (user) و مدیر (admin)
import { randomUUID } from 'node:crypto';
import { after } from 'next/server';
import { load, update } from './store';
import { need, UserError } from './errors';
import { latin, normalizeEmail, normalizePhone, cleanName, checkEmail, checkProfile, checkNewPassword, checkCode } from './validate';
import { needSecret, clientIp, adminAllowed, checkAdminCode, startSession, endSession, hashPass, checkPass, limit, forget, issueCode, dropCode, useCode, HOUR, DAY } from './security';
import { needMail, sendMail } from './mail';

const listOf = (state, role) => (role === 'admin' ? (state.admins ??= []) : state.users);
const find = (state, role, email) => listOf(state, role).find((x) => x.email === email);
const valid = (problem) => need(!problem, problem?.message, { field: problem?.field });
const loginKeys = (role, email, ip) => [`login:${role}:${ip}:${email}`, `login:${role}:${email}`];

// در همه حالت‌ها یک ایمیل فرستاده و یک کد ثبت می‌شود تا معلوم نشود چه ایمیلی حساب دارد
async function sendCode(ip, role, purpose, email, kind) {
  const name = `${role}:${purpose}:${email}`;
  // سقف‌ها: هر IP، هر ایمیل (ساعتی و روزانه، تا حدس زدن طولانی‌مدت کد ممکن نباشد)، و کل روز (Gmail)
  const perEmail = [`send:email:${email}`, `send:email-day:${email}`];
  const { code, ...timing } = await issueCode(name, [[`send:ip:${ip}`, 30, HOUR], [perEmail[0], 5, HOUR], [perEmail[1], 10, DAY], ['send:all', 400, DAY]]);
  try {
    await sendMail(email, kind, code);
  } catch (e) {
    console.error('mail:', e);
    await dropCode(name);
    // ایمیلی نرفته، پس سهمیه‌ی کاربر هم نباید مصرف شود
    await forget(...perEmail);
    throw new UserError('ارسال ایمیل ناموفق بود. کمی بعد دوباره امتحان کنید');
  }
  return timing; // زمان واقعی اعتبار کد و ارسال دوباره
}
// ایمیل اطلاع‌رسانی؛ خطای آن کار اصلی را خراب نمی‌کند
const tell = (to, kind, value) => sendMail(to, kind, value).catch((e) => console.error('mail:', e));

export const actions = {
  async signupStart(req, b, role) {
    needMail();
    const email = normalizeEmail(b.email);
    valid(checkProfile(role, b));
    const ip = clientIp(req);
    if (role === 'admin') {
      await limit([`admin-code:${ip}`, 8], ['admin-code:all', 30]);
      checkAdminCode(b.adminCode);
      need(adminAllowed(email), 'این ایمیل در فهرست مدیران مجاز (ADMIN_EMAILS) نیست', { field: 'email' });
    }
    return sendCode(ip, role, 'signup', email, find(await load(), role, email) ? 'exists' : 'signup');
  },

  async signupFinish(req, b, role) {
    const email = normalizeEmail(b.email), name = cleanName(b.name), phone = normalizePhone(b.phone);
    const password = latin(b.password), code = latin(b.code).trim();
    valid(checkProfile(role, b) || checkCode({ code }) || checkNewPassword(role, { password, email, phone }));
    await limit([`verify:${clientIp(req)}`, 30]);
    await useCode(`${role}:signup:${email}`, code);
    need(role !== 'admin' || adminAllowed(email));
    const pass = await hashPass(password);
    const { account, others } = await update((s) => {
      need(!find(s, role, email), 'این ایمیل قبلاً ثبت شده است');
      const others = role === 'admin' ? listOf(s, role).map((x) => x.email) : [];
      const account = { id: randomUUID(), email, name, ...(role === 'user' && { phone }), pass, ver: 1, createdAt: new Date().toISOString() };
      listOf(s, role).push(account);
      return { account, others };
    });
    await startSession(req, role, account);
    after(() => Promise.all(others.map((to) => tell(to, 'newAdmin', email))));
  },

  async login(req, b, role) {
    const email = normalizeEmail(b.email), password = latin(b.password);
    valid(checkEmail({ email }));
    need(password && password.length <= 128, 'رمز عبور را وارد کنید', { field: 'password' });
    const ip = clientIp(req);
    const [byIp, byEmail] = loginKeys(role, email, ip);
    await limit([byIp, 8], [byEmail, 30], [`login:ip:${ip}`, 100]);
    const account = find(await load(), role, email);
    const ok = await checkPass(password, account?.pass);
    need(ok && (role !== 'admin' || adminAllowed(email)), 'ایمیل یا رمز عبور اشتباه است');
    await forget(byIp, byEmail);
    await startSession(req, role, account);
  },

  async resetStart(req, b, role) {
    needMail();
    const email = normalizeEmail(b.email);
    valid(checkEmail({ email }));
    const known = find(await load(), role, email) && (role !== 'admin' || adminAllowed(email));
    return sendCode(clientIp(req), role, 'reset', email, known ? 'reset' : 'noaccount');
  },

  async resetFinish(req, b, role) {
    const email = normalizeEmail(b.email), password = latin(b.password), code = latin(b.code).trim();
    valid(checkEmail({ email }) || checkCode({ code }) || checkNewPassword(role, { password, email }));
    const ip = clientIp(req);
    await limit([`verify:${ip}`, 30]);
    await useCode(`${role}:reset:${email}`, code);
    const pass = await hashPass(password);
    const account = await update((s) => {
      const found = find(s, role, email);
      need(found && (role !== 'admin' || adminAllowed(email)), 'حسابی پیدا نشد');
      found.pass = pass;
      found.ver++;
      return found;
    });
    await forget(...loginKeys(role, email, ip));
    await startSession(req, role, account);
    after(() => tell(email, 'changed'));
  },

  async logout(req, b, role) {
    await endSession(role);
  },
};

export async function accountAction(req, b) {
  needSecret();
  const role = b.role === 'admin' ? 'admin' : 'user';
  return actions[b.action](req, b, role);
}
