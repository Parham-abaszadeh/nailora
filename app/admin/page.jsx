'use client';
import { useEffect, useState } from 'react';
import { useDb, api, getDb } from '../../lib/client';
import { money, label, status, weekdays, upcoming } from '../../lib/data';

const tabs = ['رزروها', 'دوره‌جویان', 'خدمات', 'دوره‌ها', 'ساعت کاری', 'اعلان‌ها'];
const cols = {
  services: [['name', 'نام'], ['minutes', 'مدت (دقیقه)', 'number'], ['price', 'قیمت (تومان)', 'number']],
  courses: [['name', 'عنوان'], ['sessions', 'تعداد جلسات', 'number'], ['capacity', 'ظرفیت', 'number'], ['price', 'هزینه (تومان)', 'number'], ['start', 'تاریخ شروع'], ['info', 'توضیحات']],
};

function Editor({ list, fields, onChange }) {
  const set = (i, k, v) => onChange(list.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  return (
    <>
      {list.map((x, i) => (
        <div className="box row" key={x.id}>
          {fields.map(([k, title, type]) => (
            <label key={k}>{title}<input type={type || 'text'} min="0" value={x[k] ?? ''} onChange={(e) => set(i, k, type ? +e.target.value : e.target.value)} /></label>
          ))}
          <label>فعال<input type="checkbox" checked={x.active} onChange={(e) => set(i, 'active', e.target.checked)} /></label>
          <button onClick={() => confirm('حذف شود؟') && onChange(list.filter((_, j) => j !== i))}>حذف</button>
        </div>
      ))}
      <button onClick={() => onChange([...list, { id: Date.now().toString(36), name: '', price: 0, minutes: 60, sessions: 1, capacity: 10, active: true }])}>افزودن مورد جدید</button>
    </>
  );
}

function Login({ db }) {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const pass = e.target.elements.pass.value;
    if (!pass) return setMsg('رمز مدیر را وارد کنید');
    setBusy(true);
    setMsg('');
    try {
      await api('adminLogin', { pass });
      if (!getDb().admin && !getDb().error) setMsg('رمز درست بود ولی مرورگر کوکی را ذخیره نکرد. کوکی‌ها را فعال کنید');
    } catch (x) {
      setMsg(x.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="adm" onSubmit={submit} method="post" noValidate>
      <h2>ورود مدیر سالن</h2>
      <input name="pass" type={show ? 'text' : 'password'} dir="ltr" placeholder="رمز مدیر" aria-label="رمز مدیر" autoComplete="current-password" autoCapitalize="none" spellCheck={false} />
      <label className="show"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />نمایش رمز</label>
      <button className="save" disabled={!db.ready || busy}>{!db.ready ? 'در حال بارگذاری…' : busy ? 'در حال ورود…' : 'ورود'}</button>
      {(msg || db.error) && <p className="err" role="alert">{msg || db.error}</p>}
      {db.error && <p className="hint">مدیر سایت: MONGODB_URI، دسترسی IP در MongoDB Atlas و لاگ سرور را بررسی کنید.</p>}
    </form>
  );
}

export default function Admin() {
  const [db] = useDb();
  const [tab, setTab] = useState(0);
  const [draft, setDraft] = useState(null);
  const [filter, setFilter] = useState('');
  const [query, setQuery] = useState('');
  const [msg, setMsg] = useState('');
  const run = (action, data, ok = '') => api(action, data).then(() => setMsg(ok), (e) => setMsg(e.message));

  useEffect(() => {
    if (!db.admin || draft) return;
    const { services, courses, hours, closed, cap } = db;
    setDraft({ services, courses, hours, closed, cap });
  }, [db, draft]);

  if (!db.admin || !draft) return <Login db={db} />;

  const set = (k, v) => { setDraft({ ...draft, [k]: v }); setMsg('تغییرات هنوز ذخیره نشده'); };
  const { bookings, enrolls, notes } = db.admin;
  const unread = notes.filter((n) => !n.read).length;
  const all = [...bookings, ...enrolls];
  const income = all.filter((x) => x.status === 'approved').reduce((sum, x) => sum + x.price, 0);
  const rows = (tab === 0 ? bookings : enrolls).filter((r) => (!filter || r.status === filter) && `${r.name} ${r.phone}`.includes(query));
  if (tab === 0) rows.sort((a, b) => `${a.day} ${a.time}`.localeCompare(`${b.day} ${b.time}`, 'fa'));

  return (
    <main className="adm">
      <div className="row"><h2>پنل مدیریت نایلورا</h2><button onClick={() => run('logout', { admin: true }).then(() => { setDraft(null); setMsg(''); })}>خروج</button></div>
      <div className="box row">
        <span>در انتظار تأیید: <b>{all.filter((x) => x.status === 'pending').length.toLocaleString('fa-IR')}</b></span>
        <span>جمع مبلغ تأییدشده‌ها: <b>{money(income)}</b></span>
      </div>
      <div className="row">
        {tabs.map((t, i) => (
          <button key={t} aria-pressed={tab === i} onClick={() => { setTab(i); if (i === 5) run('read', { admin: true }); }}>
            {t}{i === 5 && unread > 0 && ` (${unread.toLocaleString('fa-IR')})`}
          </button>
        ))}
      </div>
      {tab < 2 && (
        <>
          <div className="row">
            <input placeholder="جستجوی نام یا موبایل" value={query} onChange={(e) => setQuery(e.target.value)} />
            <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="وضعیت">
              <option value="">همه وضعیت‌ها</option>
              {Object.entries(status).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          {rows.map((r) => (
            <div className="box row" key={r.id}>
              <b>{r.title}</b><span>{r.name}</span><a href={`tel:${r.phone}`}>{r.phone}</a>
              {r.day && <span>{label(r.day)}، {r.time}</span>}
              <span>{money(r.price)}</span><em>{status[r.status]}</em>
              {r.status === 'pending' && <button className="save" onClick={() => run('status', { id: r.id, status: 'approved' })}>تأیید</button>}
              {['pending', 'approved'].includes(r.status) && <button onClick={() => confirm('رد شود؟') && run('status', { id: r.id, status: 'rejected' })}>رد</button>}
            </div>
          ))}
          {!rows.length && <p>موردی نیست.</p>}
        </>
      )}
      {tab === 2 && <Editor list={draft.services} fields={cols.services} onChange={(v) => set('services', v)} />}
      {tab === 3 && <Editor list={draft.courses} fields={cols.courses} onChange={(v) => set('courses', v)} />}
      {tab === 4 && (
        <>
          <p>ساعت‌های قابل رزرو هر روز را با ویرگول جدا کنید. خالی یعنی تعطیل.</p>
          {[6, 0, 1, 2, 3, 4, 5].map((i) => (
            <label key={i}>{weekdays[i]}<input value={draft.hours[i]} placeholder="تعطیل" onChange={(e) => set('hours', draft.hours.map((h, j) => (j === i ? e.target.value : h)))} /></label>
          ))}
          <label>تعداد رزرو هم‌زمان در هر ساعت<input type="number" min="1" value={draft.cap} onChange={(e) => set('cap', +e.target.value)} /></label>
          <p>تعطیلی خاص (روی روز بزنید):</p>
          <div className="row">
            {upcoming(30).map((d) => (
              <button key={d} aria-pressed={draft.closed.includes(d)} onClick={() => set('closed', draft.closed.includes(d) ? draft.closed.filter((x) => x !== d) : [...draft.closed, d])}>{label(d)}</button>
            ))}
          </div>
        </>
      )}
      {tab > 1 && tab < 5 && <button className="save" onClick={() => run('settings', draft, 'ذخیره شد')}>ذخیره تغییرات</button>}
      {tab === 5 && notes.map((n) => <div className="box" key={n.id}>{n.text}</div>)}
      <p role="status">{msg || db.error}</p>
    </main>
  );
}
