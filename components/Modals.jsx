'use client';
import { useEffect, useRef, useState } from 'react';
import { money, label, status, upcoming, slots } from '../lib/data';
import Loader from './Loader';
import { useDb, api, getDb } from '../lib/client';
import AuthForm from './AuthForm';

export function AccountButton() {
  const [db, user] = useDb();
  const unread = db.notes.filter((n) => !n.read).length;
  return (
    <a className="account" href="#" data-open="account" aria-label={user ? `حساب کاربری ${user.name}` : 'ورود یا ثبت نام'}>
      <i><svg aria-hidden="true"><use href={user ? '#ic-user' : '#ic-userplus'} /></svg></i>
      <span>{user ? user.name : 'ورود / ثبت نام'}</span>
      {unread > 0 && <em>{unread.toLocaleString('fa-IR')}</em>}
    </a>
  );
}

const Opt = ({ on, ...props }) => <button type="button" className="opt" aria-pressed={on} {...props} />;

const Done = ({ text, label, onClick }) => (
  <div className="mb ok">
    <span className="check">✓</span>
    <h4>{text}</h4>
    <button type="button" className="main" onClick={onClick}>{label}</button>
  </div>
);

// جلوگیری از ارسال دوباره با دو بار کلیک
function useOnce() {
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const run = async (job) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try { await job(); } finally { running.current = false; setBusy(false); }
  };
  return [busy, run];
}

function Booking({ db, user, go }) {
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState('');
  const [day, setDay] = useState('');
  const [time, setTime] = useState('');
  const [error, setError] = useState('');
  const [busy, once] = useOnce();
  const service = db.services.find((s) => s.id === picked);
  const days = upcoming(30).filter((d) => slots(db, d).length).slice(0, 10);
  const save = () => once(() => api('book', { serviceId: picked, day, time }).then(() => setStep(3), (e) => setError(e.message)));

  if (!db.ready) return <Loader text="در حال دریافت خدمات…" />;
  if (step === 0 && (!db.services.length || !days.length)) return <div className="mb ok"><h4>نوبت‌دهی آنلاین هنوز فعال نشده است</h4><p className="hint">سالن در حال ثبت خدمات و ساعت کاری است؛ به‌زودی سر بزنید.</p></div>;

  if (step === 3) return <Done text="درخواست نوبت ثبت شد و منتظر تأیید سالن است" label="مشاهده در نوبت‌های من" onClick={() => go('mine')} />;

  return (
    <div className="mb">
      {step === 0 && db.services.map((s) => (
        <Opt key={s.id} on={picked === s.id} onClick={() => setPicked(s.id)}>
          {s.image && <img className="thumb" src={`/api/image/${s.image}`} alt="" />}
          <span className="grow">{s.name}<small>{s.minutes.toLocaleString('fa-IR')} دقیقه</small></span><em>{money(s.price)}</em>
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
      <button type="button" className={step === 2 ? 'main dark' : 'main'} disabled={busy || (step === 0 && !service) || (step === 1 && !time)} onClick={() => (step === 2 ? save() : setStep(step + 1))}>
        {busy ? <><i className="spinner" />در حال ثبت…</> : step === 2 ? 'ثبت نهایی نوبت' : 'ادامه'}
      </button>
      {step > 0 && <button type="button" className="link" onClick={() => { setError(''); setStep(step - 1); }}>بازگشت</button>}
    </div>
  );
}

function Course({ db, close }) {
  const [picked, setPicked] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [busy, once] = useOnce();
  if (done) return <Done text="درخواست ثبت‌نام ثبت شد و منتظر تأیید است" label="بستن" onClick={close} />;
  const courses = db.courses.map((c) => ({
    ...c,
    left: Math.max(0, c.capacity - (db.seats[c.id] || 0)),
    joined: db.mine.some((x) => x.courseId === c.id && ['pending', 'approved'].includes(x.status)),
  }));
  const chosen = courses.find((c) => c.id === picked && !c.joined && c.left > 0);
  const enroll = () => once(() => api('enroll', { courseId: picked }).then(() => setDone(true), (e) => setError(e.message)));
  return (
    <div className="mb">
      {courses.map((c) => (
        <Opt key={c.id} on={chosen?.id === c.id} disabled={c.joined || !c.left} data-joined={c.joined || undefined} onClick={() => { setPicked(c.id); setError(''); }}>
          {c.image && <img className="thumb" src={`/api/image/${c.image}`} alt="" />}
          <span className="grow">
            {c.name}
            <small>{c.sessions.toLocaleString('fa-IR')} جلسه، {money(c.price)}</small>
            <small>{c.info} {c.start && `شروع: ${c.start}`}</small>
            <small>{c.joined ? '✓ قبلاً ثبت‌نام کرده‌اید' : c.left ? `${c.left.toLocaleString('fa-IR')} جای خالی` : 'ظرفیت تکمیل است'}</small>
          </span>
        </Opt>
      ))}
      {!courses.length && <p className="hint">در حال حاضر دوره‌ای برای ثبت‌نام نیست.</p>}
      {error && <p className="err" role="alert">{error}</p>}
      <button type="button" className="main" disabled={!chosen || busy} onClick={enroll}>{busy ? <><i className="spinner" />در حال ثبت…</> : 'تأیید ثبت‌نام'}</button>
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
          <span>{x.title}<small>{x.day && `${label(x.day)}، ${x.time} – `}{status[x.status]}{x.paid > 0 && ` – پرداخت‌شده: ${money(x.paid)}`}</small></span>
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
      const el = e.target.closest('[data-open]');
      if (!el) return;
      e.preventDefault();
      if (!el.dataset.open) return;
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
      <dialog ref={ref} className="modal" onClose={close} onClick={(e) => view !== 'auth' && e.target === ref.current && close()}>
        {view && (
          <>
            <div className="mh"><h3>{titles[view]}</h3><button type="button" onClick={close} aria-label="بستن">✕</button></div>
            {view === 'auth' && <AuthForm onDone={() => setView(next)} />}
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
