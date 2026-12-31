'use client';
// ورود، ثبت‌نام و فراموشی رمز؛ برای مشتری (role="user") و مدیر (role="admin")
import { useEffect, useState } from 'react';
import { api, getDb } from '../lib/client';
import Loader from './Loader';
import { toFa } from '../lib/data';
import { latin, normalizeEmail, normalizePhone, checkEmail, checkProfile, checkNewPassword, checkCode, MIN_PASS } from '../lib/validate';

const blank = { name: '', phone: '', email: '', adminCode: '', password: '', code: '' };
const problem = (field, message) => ({ field, message });

export default function AuthForm({ role = 'user', onDone }) {
  const [mode, setMode] = useState('login'); // login | signup | forgot
  const [sent, setSent] = useState(false); // مرحله وارد کردن کد
  const [values, setValues] = useState(blank);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [entering, setEntering] = useState(false); // لودینگ تمام‌صفحه هنگام ورود
  // زمان پایان اعتبار کد و مجاز شدن ارسال دوباره؛ از روی زمانی که سرور داده
  const [deadline, setDeadline] = useState({ expires: 0, resend: 0 });
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (!sent) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [sent, deadline]);

  const left = (at) => Math.max(0, Math.ceil((at - (now || Date.now())) / 1000));
  const life = left(deadline.expires);
  const wait = left(deadline.resend);
  const expired = sent && deadline.expires > 0 && life === 0;
  const clock = toFa(`${String(Math.floor(life / 60)).padStart(2, '0')}:${String(life % 60).padStart(2, '0')}`);
  const startClock = (t) => t.expiresIn > 0 && setDeadline({ expires: Date.now() + t.expiresIn, resend: Date.now() + (t.resendIn || 0) });

  const email = normalizeEmail(values.email);
  const password = latin(values.password);
  const code = latin(values.code).trim();

  const go = (next) => {
    setMode(next);
    setSent(false);
    setError(null);
    setValues((v) => ({ ...v, password: '', code: '' }));
  };

  const field = (name, props) => (
    <input
      key={name}
      name={name}
      aria-label={props.placeholder}
      aria-invalid={error?.field === name}
      value={values[name]}
      onChange={(e) => { setValues({ ...values, [name]: e.target.value }); setError(null); }}
      {...props}
    />
  );

  const validate = () => {
    if (sent) return checkCode({ code }) || checkNewPassword(role, { password, email, ...(mode === 'signup' && { phone: normalizePhone(values.phone) }) });
    if (mode === 'signup') return checkProfile(role, values) || (role === 'admin' && !values.adminCode.trim() ? problem('adminCode', 'کد ثبت‌نام مدیر را وارد کنید') : null);
    if (mode === 'forgot') return checkEmail(values);
    return checkEmail(values) || (password ? null : problem('password', 'رمز عبور را وارد کنید'));
  };

  const send = async (action, isStart) => {
    setBusy(true);
    setEntering(!isStart);
    setError(null);
    try {
      const result = await api(action, { ...values, role, email, password, code });
      if (isStart) {
        startClock(result);
        setValues((v) => ({ ...v, code: '' }));
        setSent(true);
      } else if (!getDb()[role]) {
        throw new Error(getDb().error || 'مرورگر نشست را ذخیره نکرد. کوکی‌ها را فعال کنید و دوباره وارد شوید');
      } else onDone?.();
    } catch (x) {
      // اگر کد همین الان فرستاده شده (مثلاً پنجره بسته و دوباره باز شده)، به مرحله کد برو
      if (x.code === 'cooldown') { startClock(x); setSent(true); }
      setError({ message: x.message, field: x.field });
    } finally {
      setBusy(false);
      setEntering(false);
    }
  };

  const startAction = mode === 'signup' ? 'signupStart' : 'resetStart';

  const submit = (e) => {
    e.preventDefault();
    if (busy) return;
    const bad = validate();
    if (bad) {
      setError(bad);
      e.target.elements[bad.field]?.focus();
      return;
    }
    if (mode === 'login') send('login');
    else if (sent) send(mode === 'signup' ? 'signupFinish' : 'resetFinish');
    else send(startAction, true);
  };

  const passwordField = (placeholder, autoComplete) => field('password', { type: show ? 'text' : 'password', placeholder, autoComplete, autoCapitalize: 'none', spellCheck: false, maxLength: 128, dir: 'ltr' });
  const emailField = () => field('email', { type: 'email', inputMode: 'email', placeholder: 'ایمیل (Gmail)', autoComplete: 'username', autoCapitalize: 'none', spellCheck: false, dir: 'ltr' });

  const label = busy ? <><i className="spinner" />لطفاً صبر کنید…</>
    : mode === 'login' ? 'ورود به حساب'
      : !sent ? 'ارسال کد به ایمیل'
        : mode === 'signup' ? 'تأیید و ساخت حساب' : 'ذخیره رمز جدید';

  return (
    <form className="mb" onSubmit={submit} method="post" noValidate>
      {entering && <Loader overlay text={mode === 'login' ? 'در حال ورود به حساب…' : mode === 'signup' ? 'در حال ساخت حساب شما…' : 'در حال ذخیره رمز جدید…'} />}
      {mode === 'forgot' || sent ? (
        <b>{mode === 'signup' ? 'تأیید ایمیل و انتخاب رمز' : 'فراموشی رمز'}</b>
      ) : (
        <div className="tabs">
          <button type="button" aria-pressed={mode === 'login'} onClick={() => go('login')}>ورود</button>
          <button type="button" aria-pressed={mode === 'signup'} onClick={() => go('signup')}>ثبت نام</button>
        </div>
      )}

      {sent ? (
        <>
          <p className="hint">ایمیلی به <bdi dir="ltr">{email}</bdi> فرستاده شد. کد ۶ رقمی آن را وارد کنید (پوشه Spam را هم ببینید).</p>
          {field('code', { placeholder: 'کد ۶ رقمی', inputMode: 'numeric', autoComplete: 'one-time-code', maxLength: 6, dir: 'ltr', className: 'code' })}
          <p className={expired ? 'timer over' : 'timer'} role="timer">
            {expired ? 'اعتبار کد تمام شد؛ کد جدید بگیرید' : deadline.expires ? <>اعتبار کد: <b dir="ltr">{clock}</b></> : null}
          </p>
          {passwordField('رمز عبور جدید', 'new-password')}
          <small className="help">حداقل {MIN_PASS[role].toLocaleString('fa-IR')} کاراکتر، شامل حرف و عدد</small>
        </>
      ) : (
        <>
          {mode === 'signup' && field('name', { placeholder: 'نام و نام خانوادگی', autoComplete: 'name', maxLength: 60 })}
          {mode === 'signup' && role === 'user' && field('phone', { type: 'tel', inputMode: 'tel', placeholder: 'شماره موبایل', autoComplete: 'tel', dir: 'ltr' })}
          {emailField()}
          {mode === 'login' && passwordField('رمز عبور', 'current-password')}
          {mode === 'signup' && role === 'admin' && field('adminCode', { type: 'password', placeholder: 'کد ثبت‌نام مدیر', autoComplete: 'off', dir: 'ltr' })}
        </>
      )}

      {(sent || mode === 'login') && <label className="show"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />نمایش رمز</label>}
      {error && <p className="err" role="alert">{error.message}</p>}
      <button className="main" disabled={busy || expired}>{label}</button>

      {mode === 'login' && <button type="button" className="link" onClick={() => go('forgot')}>رمز را فراموش کرده‌ام</button>}
      {sent && (
        <button type="button" className="link" disabled={busy || wait > 0} onClick={() => send(startAction, true)}>
          ارسال دوباره کد{wait > 0 && ` (${wait.toLocaleString('fa-IR')} ثانیه)`}
        </button>
      )}
      {sent && <button type="button" className="link" onClick={() => go(mode)}>ویرایش اطلاعات</button>}
      {mode === 'forgot' && <button type="button" className="link" onClick={() => go('login')}>بازگشت به ورود</button>}
    </form>
  );
}
