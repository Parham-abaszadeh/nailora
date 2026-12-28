'use client';
import { useEffect, useState } from 'react';
import { api } from '../../lib/client';

const tabs = [['bookings', 'نوبت‌های رزرو شده'], ['courses', 'هنرجویان دوره‌ها']];

export default function Admin() {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('bookings');
  const [signup, setSignup] = useState(false);
  const [error, setError] = useState('');

  const [info, setInfo] = useState('');

  const load = () => api(null, '?admin').then(setData).catch((e) => setError(e.message));
  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, []);
  const run = async (body) => {
    setError('');
    setInfo('');
    try {
      const res = await api(body);
      if (body.action === 'approve') setInfo(res.sent ? 'تأیید شد و اعلان برای مشتری ارسال شد.' : 'تأیید شد، ولی اعلان ارسال نشد. از واتساپ خبر دهید.');
    } catch (e) { setError(e.message); }
    await load();
  };
  const alert = error && <p className="err" role="alert">{error}</p>;

  if (!data) return <main className="admin">{alert || <p>در حال بارگذاری…</p>}</main>;

  if (!data.admin) return (
    <main className="admin login">
      <form className="box mb" onSubmit={(e) => { e.preventDefault(); run({ ...Object.fromEntries(new FormData(e.target)), action: signup ? 'admin-signup' : 'admin-login' }); }}>
        <h3>پنل مدیریت سالن نایلورا</h3>
        <div className="tabs">
          {['ورود ادمین', 'ثبت نام ادمین'].map((label, i) => (
            <button type="button" key={label} aria-pressed={signup === !!i} onClick={() => { setSignup(!!i); setError(''); }}>{label}</button>
          ))}
        </div>
        <input name="email" type="email" placeholder="ایمیل" aria-label="ایمیل" autoComplete="email" required />
        <input name="pass" type="password" placeholder="رمز عبور" aria-label="رمز عبور" required />
        {signup && <input name="code" type="password" placeholder="کد دعوت مدیر" aria-label="کد دعوت مدیر" required />}
        {alert}
        <button className="main dark">{signup ? 'ساخت حساب مدیر' : 'ورود به داشبورد'}</button>
      </form>
    </main>
  );

  return (
    <main className="admin">
      <div className="bar">
        <h3>پنل مدیریت</h3>
        <button type="button" className="btn ghost" onClick={() => run({ action: 'admin-logout' })}>خروج</button>
      </div>
      <div className="tabs">
        {tabs.map(([key, label]) => (
          <button type="button" key={key} aria-pressed={tab === key} onClick={() => setTab(key)}>{label} ({data[key].length})</button>
        ))}
      </div>
      {alert}
      {info && <p className="hint" role="status">{info}</p>}
      {!data[tab].length && <p className="hint">هنوز موردی ثبت نشده است.</p>}
      {data[tab].map((item) => {
        const done = item.status === 'approved';
        const text = encodeURIComponent(`${item.name} عزیز، ${tab === 'bookings' ? `نوبت ${item.title} در ${item.info}` : `ثبت‌نام شما در ${item.title}`}${done ? ' تأیید شد.' : ' دریافت شد.'} سالن نایلورا`);
        return (
          <article className="box row" key={item._id}>
            <p>{item.code && <em dir="ltr">{item.code}</em>}<b>{item.name}</b><mark className={done ? 'ok' : ''}>{done ? 'تأیید شده' : 'در انتظار تأیید'}</mark></p>
            <p>{item.title} · {item.info}</p>
            <p dir="ltr">{item.phone}</p>
            <div>
              {!done && <button type="button" className="btn" onClick={() => run({ action: 'approve', kind: tab, id: item._id })}>تأیید و ارسال اعلان</button>}
              <a className="btn wa" href={`https://wa.me/98${item.phone.slice(1)}?text=${text}`} target="_blank" rel="noreferrer">واتساپ</a>
              <button type="button" className="link" onClick={() => window.confirm('این مورد حذف شود؟') && run({ action: 'remove', kind: tab, id: item._id })}>حذف</button>
            </div>
          </article>
        );
      })}
    </main>
  );
}
