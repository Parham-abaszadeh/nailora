'use client';
// مشتریان، پرداخت‌ها، گزارش‌ها، تنظیمات و پیام‌ها
import { useState } from 'react';
import { money, methods, label, faDate, monthOf, toFa } from '../../lib/data';
import { Icon, Dialog, PayDialog, Status, Empty, AreaChart, Bars, paidOf, fa, compact } from './ui';
import { stats } from './Dashboard';

export function Customers({ admin, focus }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(focus?.id || '');
  const history = (c) => [...admin.bookings, ...admin.enrolls].filter((x) => x.uid === c.id);
  const total = (c) => admin.payments.filter((p) => p.uid === c.id).reduce((s, p) => s + p.amount, 0);
  const rows = admin.customers.filter((c) => `${c.name} ${c.phone} ${c.email}`.includes(query)).reverse();
  const person = admin.customers.find((c) => c.id === open);
  return (
    <>
      <div className="filters"><input placeholder="جستجوی نام، موبایل یا ایمیل" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
      {rows.map((c) => (
        <div className="card-ad item" key={c.id}>
          <span className="avatar">{c.name.slice(0, 1)}</span>
          <div className="who"><b>{c.name}</b><a href={`tel:${c.phone}`} dir="ltr">{toFa(c.phone)}</a></div>
          <div className="what"><b dir="ltr">{c.email}</b><small>عضویت: {faDate(c.createdAt)}</small></div>
          <div className="tags"><span className="tag">{fa(history(c).length)} درخواست</span><span className="tag approved">{money(total(c))}</span></div>
          <div className="ops"><button type="button" className="soft" onClick={() => setOpen(c.id)}>پروفایل</button></div>
        </div>
      ))}
      {!rows.length && <Empty>{query ? 'مشتری‌ای پیدا نشد.' : 'هنوز مشتری ثبت‌نام نکرده است.'}</Empty>}
      {person && (
        <Dialog title={person.name} onClose={() => setOpen('')}>
          <div className="mb">
            <div className="sum">
              <p>موبایل:<a href={`tel:${person.phone}`} dir="ltr">{toFa(person.phone)}</a></p>
              <p>ایمیل:<b dir="ltr">{person.email}</b></p>
              <p>عضویت:<b>{faDate(person.createdAt)}</b></p>
              <p>جمع پرداختی:<b>{money(total(person))}</b></p>
            </div>
            <b>سوابق</b>
            {history(person).map((x) => (
              <div className="opt" key={x.id}>
                <span>{x.title}<small>{x.day ? `${label(x.day)}، ${x.time}` : faDate(x.createdAt)} · {money(x.price)}</small></span>
                <Status value={x.status} />
              </div>
            ))}
            {!history(person).length && <p className="hint">هنوز درخواستی ثبت نکرده است.</p>}
          </div>
        </Dialog>
      )}
    </>
  );
}

export function Payments({ admin, act, api }) {
  const [pay, setPay] = useState(null);
  const due = [...admin.bookings, ...admin.enrolls].filter((x) => x.status === 'approved' && paidOf(admin, x.id) < x.price);
  const month = monthOf(new Date().toISOString());
  const sum = (list) => list.reduce((s, p) => s + p.amount, 0);
  return (
    <>
      <div className="summary">
        <div className="card-ad"><span>دریافتی این ماه</span><b>{money(sum(admin.payments.filter((p) => monthOf(p.at) === month)))}</b></div>
        <div className="card-ad"><span>کل دریافتی</span><b>{money(sum(admin.payments))}</b></div>
        <div className="card-ad"><span>مانده از مشتریان</span><b>{money(due.reduce((s, x) => s + x.price - paidOf(admin, x.id), 0))}</b></div>
      </div>
      <div className="card-ad">
        <h3>در انتظار تسویه</h3>
        {due.map((x) => (
          <div className="req" key={x.id}>
            <span className="round"><Icon name="wallet" /></span>
            <p><b>{x.name} — {x.title}</b><small>باقی‌مانده: {money(x.price - paidOf(admin, x.id))}</small></p>
            <button type="button" className="soft" onClick={() => setPay(x)}>ثبت پرداخت</button>
          </div>
        ))}
        {!due.length && <p className="hint">مورد تسویه‌نشده‌ای نیست.</p>}
      </div>
      <div className="card-ad">
        <h3>تراکنش‌ها</h3>
        {admin.payments.map((p) => (
          <div className="req" key={p.id}>
            <span className="round"><Icon name="wallet" /></span>
            <p><b>{p.name} — {p.title}</b><small>{faDate(p.at)} · {methods[p.method]}</small></p>
            <b className="amount">{money(p.amount)}</b>
            <button type="button" className="plain" onClick={() => confirm('این تراکنش حذف شود؟') && act('removePayment', { id: p.id }, 'تراکنش حذف شد')}>حذف</button>
          </div>
        ))}
        {!admin.payments.length && <p className="hint">هنوز پرداختی ثبت نشده است.</p>}
      </div>
      {pay && <PayDialog item={pay} paid={paidOf(admin, pay.id)} api={api} onClose={() => setPay(null)} />}
    </>
  );
}

const count = (list, key, value = () => 1) => Object.entries(list.reduce((o, x) => ({ ...o, [key(x)]: (o[key(x)] || 0) + value(x) }), {})).sort((a, b) => b[1] - a[1]).slice(0, 6);

export function Reports({ admin }) {
  const s = stats(admin);
  const active = (list) => list.filter((x) => ['pending', 'approved'].includes(x.status));
  return (
    <>
      <div className="split">
        <div className="card-ad"><h3>درآمد ۶ ماه اخیر</h3><AreaChart labels={s.months.map((m) => m.name)} values={s.revenue} format={compact} /></div>
        <div className="card-ad"><h3>رزروهای ۶ ماه اخیر</h3><AreaChart labels={s.months.map((m) => m.name)} values={s.bookings} format={fa} /></div>
        <div className="card-ad"><h3>پرطرفدارترین خدمات</h3><Bars rows={count(active(admin.bookings), (x) => x.title)} /></div>
        <div className="card-ad"><h3>ثبت‌نام دوره‌ها</h3><Bars rows={count(active(admin.enrolls), (x) => x.title)} /></div>
        <div className="card-ad"><h3>روش‌های پرداخت</h3><Bars rows={count(admin.payments, (p) => methods[p.method], (p) => p.amount)} format={money} /></div>
        <div className="card-ad"><h3>وضعیت نوبت‌ها</h3><Bars rows={count(admin.bookings, (x) => ({ pending: 'در انتظار', approved: 'تأیید شده', rejected: 'رد شده', canceled: 'لغو شده' })[x.status])} /></div>
      </div>
    </>
  );
}

const SALON = [
  ['about', 'معرفی سالن (در بخش «درباره ما» نمایش داده می‌شود)', 'textarea'],
  ['address', 'آدرس سالن'],
  ['phone', 'تلفن تماس'],
  ['instagram', 'آیدی اینستاگرام'],
  ['telegram', 'آیدی تلگرام'],
  ['whatsapp', 'شماره واتساپ'],
];

export function Settings({ admin, db, act, logout }) {
  const [v, setV] = useState(db.salon);
  const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    await act('saveSalon', { salon: v }, 'اطلاعات سالن ذخیره شد');
    setBusy(false);
  };
  return (
    <div className="split">
      <form className="card-ad mb" onSubmit={save} noValidate>
        <h3>اطلاعات سایت</h3>
        {SALON.map(([k, title, type]) => (
          <div className="field" key={k}>
            <span>{title}</span>
            {type === 'textarea' ? <textarea name={k} aria-label={title} rows={5} value={v[k] || ''} onChange={(e) => setV({ ...v, [k]: e.target.value })} /> : <input name={k} aria-label={title} value={v[k] || ''} onChange={(e) => setV({ ...v, [k]: e.target.value })} />}
          </div>
        ))}
        <button className="main" disabled={busy}>{busy ? <><i className="spinner" />در حال ذخیره…</> : 'ذخیره اطلاعات'}</button>
      </form>
      <div className="card-ad account-box">
        <h3>حساب مدیر</h3>
        <span className="avatar big">{admin.me.name.slice(0, 1)}</span>
        <b>{admin.me.name}</b>
        <span dir="ltr">{admin.me.email}</span>
        <p className="hint">برای تغییر رمز، خارج شوید و «رمز را فراموش کرده‌ام» را بزنید.</p>
        <a className="soft" href="/" target="_blank">مشاهده سایت</a>
        <button type="button" className="plain" onClick={logout}>خروج از حساب</button>
      </div>
    </div>
  );
}

export function Messages({ admin }) {
  if (!admin.notes.length) return <Empty>پیامی ندارید.</Empty>;
  return admin.notes.map((n) => (
    <div className={n.read ? 'card-ad req' : 'card-ad req new'} key={n.id}>
      <span className="round"><Icon name="chat" /></span>
      <p>{n.text}</p>
    </div>
  ));
}
