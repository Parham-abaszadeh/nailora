// ارسال ایمیل با Gmail. متن ایمیل‌ها هیچ‌وقت شامل نوشته‌ی کاربر نیست (جلوگیری از سوءاستفاده برای اسپم)
import nodemailer from 'nodemailer';
import { need } from './errors';
import { CODE_LIFE } from './security';

const dev = process.env.NODE_ENV !== 'production';
const user = (process.env.GMAIL_USER || '').trim();
const pass = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s/g, '');
let transport;

export const needMail = () => need(dev || (user && pass), 'تنظیمات سرور کامل نیست: GMAIL_USER و GMAIL_APP_PASSWORD تعریف نشده‌اند');

const life = (CODE_LIFE / 60000).toLocaleString('fa-IR'); // دقیقه
const messages = {
  signup: (code) => ['کد تأیید ثبت‌نام نایلورا', 'برای ساخت حساب، این کد را وارد کنید. کد ' + life + ' دقیقه اعتبار دارد.', code],
  reset: (code) => ['کد تغییر رمز نایلورا', 'برای تعیین رمز جدید، این کد را وارد کنید. کد ' + life + ' دقیقه اعتبار دارد.', code],
  exists: () => ['شما در نایلورا حساب دارید', 'برای این ایمیل قبلاً حساب ساخته شده است. اگر رمز را فراموش کرده‌اید، در صفحه ورود «فراموشی رمز» را بزنید.'],
  noaccount: () => ['درخواست تغییر رمز نایلورا', 'برای این ایمیل حسابی وجود ندارد. اگر می‌خواهید حساب بسازید، «ثبت‌نام» را بزنید.'],
  changed: () => ['رمز حساب نایلورا تغییر کرد', 'رمز عبور حساب شما تغییر کرد و از دستگاه‌های دیگر خارج شدید. اگر کار شما نبوده، همین حالا از «فراموشی رمز» استفاده کنید و رمز ایمیل خود را هم عوض کنید.'],
  newAdmin: (email) => ['مدیر جدید در پنل نایلورا', `حساب مدیر جدیدی با ایمیل ${email} ساخته شد. اگر او را نمی‌شناسید، ADMIN_SIGNUP_CODE را عوض کنید و ADMIN_EMAILS را تنظیم کنید.`],
};

export async function sendMail(to, kind, value) {
  const [subject, body, code] = messages[kind](value);
  const footer = 'اگر این درخواست از طرف شما نبوده، این ایمیل را نادیده بگیرید.';
  if (!user || !pass) {
    // فقط در حالت توسعه (needMail در حالت آنلاین جلوی این را می‌گیرد)
    console.log(`\n[ایمیل آزمایشی] به ${to} | ${subject}${code ? ` | کد: ${code}` : ''}\n`);
    return;
  }
  transport ??= nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user, pass }, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000 });
  await transport.sendMail({
    from: { name: 'نایلورا', address: user },
    to,
    subject,
    text: [body, code, footer].filter(Boolean).join('\n\n'),
    html: `<div dir="rtl" style="font-family:Tahoma,sans-serif;max-width:420px;margin:auto;text-align:center;color:#251d36"><h2 style="color:#d9437c">Nailora</h2><p style="line-height:2">${body}</p>${code ? `<p dir="ltr" style="font-size:34px;font-weight:bold;letter-spacing:8px;background:#fdf2f6;border-radius:16px;padding:14px">${code}</p>` : ''}<p style="font-size:12px;color:#7d6a75">${footer}</p></div>`,
  });
}
