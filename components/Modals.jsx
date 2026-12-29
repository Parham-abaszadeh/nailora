'use client';
import { useEffect, useRef, useState } from 'react';
import { money, label, status, upcoming, slots } from '../lib/data';
import { useDb, api, getDb } from '../lib/client';

export function AccountButton() {
  const [db, user] = useDb();
  const unread = db.notes.filter((n) => !n.read).length;
  return <a className="btn ghost account" href="#" data-open="account">{user ? user.name : 'ورود / ثبت نام'}{unread > 0 && ` (${unread.toLocaleString('fa-IR')})`}</a>;
}

const Opt = ({ on, ...props }) => <button type="button" className="opt" aria-pressed={on} {...props} />;

const Done = ({ text, label, onClick }) => (
  <div className="mb ok">
    <span className="check">✓</span>
    <h4>{text}</h4>
    <button type="button" className="main" onClick={onClick}>{label}</button>
  </div>
);

function Auth({ onDone }) {
  const [signup, setSignup] = useState(false);
  const [error, setError] = useState('');
  const submit = (e) => {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.target));
    const latin = (s) => s.replace(/[۰-۹٠-٩]/g, (d) => d.charCodeAt(0) & 15);
    const phone = latin(form.phone).trim();
    const pass = latin(form.pass);
    api(signup ? 'signup' : 'login', { name: form.name, phone, pass }).then(onDone, (x) => setError(x.message));
  };
  return (
    <form className="mb" onSubmit={submit} noValidate>
      <div className="tabs">
        {['ورود مشتری', 'ثبت نام مشتری'].map((label, i) => (
          <button type="button" key={label} aria-pressed={signup === !!i} onClick={() => { setSignup(!!i); setError(''); }}>{label}</button>
        ))}
      </div>
      {signup && <input name="name" placeholder="نام و نام خانوادگی" aria-label="نام و نام خانوادگی" autoComplete="name" />}
      <input name="phone" type="tel" placeholder="09123456789" aria-label="شماره موبایل" autoComplete="tel" />
      <input name="pass" type="password" placeholder="رمز عبور" aria-label="رمز عبور" />
      {error && <p className="err" role="alert">{error}</p>}
      <button className="main">{signup ? 'ایجاد حساب و ادامه' : 'ورود به حساب'}</button>
    </form>
  );
}

function Booking({ db, user, go }) {
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState('');
  const [day, setDay] = useState('');
  const [time, setTime] = useState('');
  const [error, setError] = useState('');
  const service = db.services.find((s) => s.id === picked);
  const days = upcoming(30).filter((d) => slots(db, d).length).slice(0, 10);
  const save = () => api('book', { serviceId: picked, day, time }).then(() => setStep(3), (e) => setError(e.message));

  if (step === 3) return <Done text="درخواست نوبت ثبت شد و منتظر تأیید سالن است" label="مشاهده در نوبت‌های من" onClick={() => go('mine')} />;

  return (
    <div className="mb">
      {step === 0 && db.services.filter((s) => s.active).map((s) => (
        <Opt key={s.id} on={picked === s.id} onClick={() => setPicked(s.id)}>
          <span>{s.name}<small>{s.minutes.toLocaleString('fa-IR')} دقیقه</small></span><em>{money(s.price)}</em>
        </Opt>
      ))}
      {step === 1 && (
        <>
          <b>روز</b>
          <div className="chips">
            {days.map((d) => <Opt key={d} on={day === d} onClick={() => { setDay(d); setTime(''); }}>{label(d)}</Opt>)}
          </div>
          <b>ساعت</b>
          <div className="chips">
            {day && slots(db, day).map((t) => <Opt key={t} on={time === t} disabled={db.taken[`${day} ${t}`] >= db.cap} onClick={() => setTime(t)}>{t}</Opt>)}
          </div>
        </>
      )}
      {step === 2 && (
        <div className="sum">
          <p>مشتری:<b>{user.name}</b></p>
          <p>خدمت:<b>{service?.name}</b></p>
          <p>زمان:<b>{label(day)} – {time}</b></p>
        </div>
      )}
      {error && <p className="err" role="alert">{error}</p>}
      <button type="button" className={step === 2 ? 'main dark' : 'main'} disabled={(step === 0 && !service) || (step === 1 && !time)} onClick={() => (step === 2 ? save() : setStep(step + 1))}>
        {step === 2 ? 'ثبت نهایی نوبت' : 'ادامه'}
      </button>
      {step > 0 && <button type="button" className="link" onClick={() => { setError(''); setStep(step - 1); }}>بازگشت</button>}
    </div>
  );
}

function Course({ db, close }) {
  const [picked, setPicked] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  if (done) return <Done text="درخواست ثبت‌نام ثبت شد و منتظر تأیید است" label="بستن" onClick={close} />;
  return (
    <div className="mb">
      {db.courses.filter((c) => c.active).map((c) => (
        <Opt key={c.id} on={picked === c.id} disabled={db.seats[c.id] >= c.capacity} onClick={() => setPicked(c.id)}>
          <span>{c.name}<small>{c.sessions.toLocaleString('fa-IR')} جلسه، {money(c.price)}</small><small>{c.info} {c.start && `شروع: ${c.start}`}</small></span>
        </Opt>
      ))}
      {error && <p className="err" role="alert">{error}</p>}
      <button type="button" className="main" disabled={!picked} onClick={() => api('enroll', { courseId: picked }).then(() => setDone(true), (e) => setError(e.message))}>تأیید ثبت‌نام</button>
    </div>
  );
}

function Mine({ db, user, go, close }) {
  useEffect(() => { if (db.notes.some((n) => !n.read)) api('read').catch(() => {}); }, [db.notes]);
  return (
    <div className="mb">
      <b>{user.name}</b>
      {db.mine.map((x) => (
        <div className="opt" key={x.id}>
          <span>{x.title}<small>{x.day && `${label(x.day)}، ${x.time} – `}{status[x.status]}</small></span>
          {['pending', 'approved'].includes(x.status) && <button type="button" className="link" onClick={() => confirm('لغو شود؟') && api('status', { id: x.id, status: 'canceled' }).catch(() => {})}>لغو</button>}
        </div>
      ))}
      {!db.mine.length && <p className="hint">هنوز چیزی ثبت نکرده‌اید.</p>}
      {db.notes.length > 0 && <b>اعلان‌ها</b>}
      {db.notes.slice(0, 5).map((n) => <p className="hint" key={n.id}>{n.text}</p>)}
      <button type="button" className="main" onClick={() => go('book')}>رزرو نوبت جدید</button>
      <button type="button" className="link" onClick={() => api('logout').then(close)}>خروج از حساب</button>
    </div>
  );
}

const titles = { auth: 'حساب کاربری مشتریان', book: 'رزرو نوبت آنلاین', course: 'ثبت‌نام دوره‌های آموزشی', mine: 'نوبت‌های من' };

export default function Modals() {
  const [db, user] = useDb();
  const [view, setView] = useState(null);
  const [next, setNext] = useState('mine');
  const [toast, setToast] = useState('');
  const ref = useRef(null);
  const close = () => setView(null);

  useEffect(() => {
    const onClick = (e) => {
      const el = e.target.closest('[data-open],[data-soon]');
      if (!el) return;
      e.preventDefault();
      if (!el.dataset.open) return setToast('این بخش در مرحله بعد ساخته می‌شود');
      const target = el.dataset.open === 'account' ? 'mine' : el.dataset.open;
      setNext(target);
      setView(getDb().user ? target : 'auth');
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  useEffect(() => {
    const dialog = ref.current;
    if (view && !dialog.open) dialog.showModal();
    if (!view && dialog.open) dialog.close();
  }, [view]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 2500);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const fresh = db.notes.find((n) => !n.read);
    if (fresh) setToast(fresh.text);
  }, [db.notes[0]?.id]);

  const note = <div className={toast ? 'toast show' : 'toast'} role="status">{toast}</div>;
  const props = { db, user, close, go: setView, notify: setToast };

  return (
    <>
      <dialog ref={ref} className="modal" onClose={close} onClick={(e) => e.target === ref.current && close()}>
        {view && (
          <>
            <div className="mh"><h3>{titles[view]}</h3><button type="button" onClick={close} aria-label="بستن">✕</button></div>
            {view === 'auth' && <Auth onDone={() => setView(next)} />}
            {view === 'book' && user && <Booking {...props} />}
            {view === 'course' && user && <Course {...props} />}
            {view === 'mine' && user && <Mine {...props} />}
            {note}
          </>
        )}
      </dialog>
      {!view && note}
    </>
  );
}
