'use client';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { services, courses, times, nextDays } from '../lib/data';
import { api, getDb, refresh, useDb } from '../lib/client';
import PushButton, { currentSubscription } from './PushButton';

export function AccountButton() {
  const [, user] = useDb();
  return <a className="btn ghost account" href="#" data-open="account">{user ? user.name : 'ورود / ثبت نام'}</a>;
}

const Opt = ({ on, ...props }) => <button type="button" className="opt" aria-pressed={on} {...props} />;

const Done = ({ text, label, onClick }) => (
  <div className="mb ok">
    <span className="check">✓</span>
    <h4>{text}</h4>
    <PushButton />
    <button type="button" className="main" onClick={onClick}>{label}</button>
  </div>
);

function Auth({ onDone }) {
  const [signup, setSignup] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.target));
    try {
      await api({ ...form, action: signup ? 'signup' : 'login' });
      await refresh();
      onDone();
    } catch (err) { setError(err.message); }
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

function Booking({ db, user, notify, go }) {
  const [step, setStep] = useState(0);
  const [service, setService] = useState(0);
  const [days] = useState(nextDays);
  const [day, setDay] = useState(days[0]);
  const [time, setTime] = useState('');
  const [code, setCode] = useState('');
  const slot = (t) => `${day.key} ${t}`;
  const when = `${day.label} – ${time}`;

  const save = async () => {
    try {
      const { code: next } = await api({ action: 'book', service, day: day.key, time });
      await refresh();
      setCode(next);
      setStep(3);
      notify(`نوبت شما با کد ${next} ثبت شد`);
    } catch (err) {
      notify(err.message);
      setTime('');
      setStep(1);
      refresh();
    }
  };

  if (step === 3) return <Done text={`نوبت شما با کد ${code} ثبت شد`} label="مشاهده در نوبت‌های من" onClick={() => go('mine')} />;

  return (
    <div className="mb">
      {step === 0 && services.map(([name, duration, price], i) => (
        <Opt key={name} on={service === i} onClick={() => setService(i)}>
          <span>{name}<small>{duration}</small></span><em>{price}</em>
        </Opt>
      ))}
      {step === 1 && (
        <>
          <b>روز</b>
          <div className="chips">
            {days.map((d) => <Opt key={d.key} on={day.key === d.key} onClick={() => { setDay(d); setTime(''); }}>{d.label}</Opt>)}
          </div>
          <b>ساعت</b>
          <div className="chips">
            {times.map((t) => <Opt key={t} on={time === t} disabled={db.taken.includes(slot(t))} onClick={() => setTime(t)}>{t}</Opt>)}
          </div>
        </>
      )}
      {step === 2 && (
        <div className="sum">
          <p>مشتری:<b>{user.name}</b></p>
          <p>خدمت:<b>{services[service][0]}</b></p>
          <p>زمان:<b>{when}</b></p>
        </div>
      )}
      <button type="button" className={step === 2 ? 'main dark' : 'main'} disabled={step === 1 && !time} onClick={() => (step === 2 ? save() : setStep(step + 1))}>
        {step === 2 ? 'ثبت نهایی نوبت' : 'ادامه'}
      </button>
      {step > 0 && <button type="button" className="link" onClick={() => setStep(step - 1)}>بازگشت</button>}
    </div>
  );
}

function Course({ db, user, notify, close }) {
  const [selected, setSelected] = useState(0);
  const [done, setDone] = useState(false);
  const message = 'درخواست ثبت‌نام دوره ثبت شد';
  if (done) return <Done text={message} label="بستن" onClick={close} />;
  const save = async () => {
    try {
      await api({ action: 'enroll', course: selected });
      await refresh();
      setDone(true);
      notify(message);
    } catch (err) { notify(err.message); }
  };
  return (
    <div className="mb">
      {courses.map(([name, info], i) => (
        <Opt key={name} on={selected === i} onClick={() => setSelected(i)}><span>{name}<small>{info}</small></span></Opt>
      ))}
      <button type="button" className="main" onClick={save}>تأیید ثبت‌نام</button>
    </div>
  );
}

function Mine({ db, user, go, close }) {
  const items = [...db.bookings, ...db.courses].map((x) => [x.title, [x.code, x.info, x.status === 'approved' ? 'تأیید شده' : 'در انتظار تأیید'].filter(Boolean).join(' · ')]);
  return (
    <div className="mb">
      <b>{user.name}</b>
      {items.map(([title, info], i) => <div className="opt" key={i}><span>{title}<small>{info}</small></span></div>)}
      {!items.length && <p className="hint">هنوز چیزی ثبت نکرده‌اید.</p>}
      <PushButton />
      <button type="button" className="main" onClick={() => go('book')}>رزرو نوبت جدید</button>
      <button type="button" className="link" onClick={async () => { await api({ action: 'logout', endpoint: (await currentSubscription())?.endpoint }); await refresh(); close(); }}>خروج از حساب</button>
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
      refresh();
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
