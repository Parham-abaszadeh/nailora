'use client';
import { useEffect, useState } from 'react';
import './admin.css';
import { useDb, api } from '../../lib/client';
import AuthForm from '../../components/AuthForm';
import Loader from '../../components/Loader';
import Progress from '../../components/Progress';
import Dashboard from '../../components/admin/Dashboard';
import { Requests, Catalog, Courses, Hours } from '../../components/admin/Manage';
import { Customers, Payments, Reports, Settings, Messages } from '../../components/admin/Business';
import { Icon, fa } from '../../components/admin/ui';
import { faDate, toFa } from '../../lib/data';

const PAGES = {
  dashboard: ['داشبورد', 'داشبورد مدیریتی', 'آمار، درآمد، رزروها و درخواست‌های اخیر', 'home'],
  bookings: ['رزروها', 'مدیریت رزروها', 'لیست نوبت‌ها، وضعیت و زمان‌بندی', 'calendar'],
  customers: ['مشتریان', 'مدیریت مشتریان', 'پروفایل و سوابق مشتریان', 'users'],
  services: ['خدمات', 'مدیریت خدمات', 'خدمات ناخن، تصاویر و قیمت‌ها', 'bag'],
  courses: ['دوره‌ها و هنرجویان', 'دوره‌ها و هنرجویان', 'ثبت‌نام، تأیید و مدیریت دوره‌ها', 'cap'],
  payments: ['پرداخت‌ها', 'مدیریت پرداخت‌ها', 'تراکنش‌ها و وضعیت پرداخت', 'wallet'],
  reports: ['گزارش‌ها', 'گزارش‌ها و آمار', 'تحلیل درآمد و عملکرد سالن', 'chart'],
  staff: ['کارکنان', 'کارکنان و ساعت کاری', 'مدیریت پرسنل و برنامه کاری', 'team'],
  settings: ['تنظیمات', 'تنظیمات سایت', 'پیکربندی سایت و حساب مدیر', 'gear'],
  messages: ['پیام‌ها', 'پیام‌ها', 'اعلان درخواست‌های جدید', 'chat'],
};
const MENU = Object.keys(PAGES).filter((k) => k !== 'messages');

function Login({ db }) {
  return (
    <div className="ad-login">
      <main className="authcard">
        <div className="logo"><Icon name="lotus" />Nailora<small>Nail Salon &amp; Academy</small></div>
        <h2>ورود مدیر سالن</h2>
        <AuthForm role="admin" />
        {db.error && <p className="err" role="alert">{db.error}</p>}
      </main>
    </div>
  );
}

function Search({ admin, go }) {
  const [q, setQ] = useState('');
  const hits = q.trim().length < 2 ? [] : [
    ...admin.customers.filter((c) => `${c.name} ${c.phone} ${c.email}`.includes(q)).map((c) => ({ key: c.id, text: c.name, sub: 'مشتری', to: ['customers', { id: c.id }] })),
    ...admin.bookings.filter((x) => `${x.name} ${x.title} ${x.phone}`.includes(q)).map((x) => ({ key: x.id, text: `${x.name} — ${x.title}`, sub: 'نوبت', to: ['bookings', { id: x.id }] })),
    ...admin.enrolls.filter((x) => `${x.name} ${x.title} ${x.phone}`.includes(q)).map((x) => ({ key: x.id, text: `${x.name} — ${x.title}`, sub: 'دوره', to: ['courses', { id: x.id, tab: 'students' }] })),
  ].slice(0, 6);
  return (
    <div className="find">
      <Icon name="search" />
      <input placeholder="جستجو در پنل…" aria-label="جستجو در پنل" value={q} onChange={(e) => setQ(e.target.value)} />
      {q.trim().length >= 2 && (
        <div className="results">
          {hits.map((h) => <button type="button" key={h.key} onClick={() => { setQ(''); go(...h.to); }}>{h.text}<small>{h.sub}</small></button>)}
          {!hits.length && <p>چیزی پیدا نشد</p>}
        </div>
      )}
    </div>
  );
}

export default function Admin() {
  const [db] = useDb();
  const [view, setView] = useState({ page: 'dashboard', n: 0 });
  const [menu, setMenu] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const sync = () => { const page = location.hash.slice(1); setView((v) => ({ page: PAGES[page] ? page : 'dashboard', n: v.n + 1 })); };
    sync();
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(timer);
  }, [toast]);
  const unread = db.admin?.notes.filter((n) => !n.read).length || 0;
  useEffect(() => { if (view.page === 'messages' && unread) api('read', { admin: true }).catch(() => {}); }, [view.page, unread]);

  if (!db.ready) return <Loader page text="در حال بارگذاری پنل…" />;
  if (!db.admin) return <><Progress /><Login db={db} /></>;

  const admin = db.admin;
  const go = (page, focus) => {
    setView((v) => ({ page, focus, n: v.n + 1 }));
    setMenu(false);
    history.pushState(null, '', `#${page}`);
    window.scrollTo(0, 0);
  };
  const act = async (action, data, ok) => {
    try { await api(action, data); if (ok) setToast({ text: ok }); return true; } catch (e) { setToast({ text: e.message, bad: true }); return false; }
  };
  const logout = () => act('logout', { role: 'admin' });
  const [, title, subtitle] = PAGES[view.page];
  const props = { admin, db, act, api, go, focus: view.focus };

  return (
    <div className="ad">
      <Progress />
      <div className="ad-main">
        <div className="ad-top">
          <button type="button" className="burger" aria-label="منو" aria-expanded={menu} onClick={() => setMenu(!menu)}><Icon name="menu" /></button>
          <div className="brand"><Icon name="lotus" /><b>Nailora</b><small>Nail Salon &amp; Academy</small></div>
          <span className="today"><Icon name="calendar" />امروز: {new Date().toLocaleDateString('fa-IR', { weekday: 'long', timeZone: 'Asia/Tehran' })} {faDate(new Date().toISOString())}</span>
          <Search admin={admin} go={go} />
          <button type="button" className="bell" aria-label={`پیام‌ها: ${toFa(unread)} خوانده‌نشده`} onClick={() => go('messages')}><Icon name="bell" />{unread > 0 && <i>{fa(unread)}</i>}</button>
        </div>
        {view.page !== 'dashboard' && <div className="ad-head"><h1>{title}</h1><p>{subtitle}</p></div>}
        {/* key: هر بار رفتن به صفحه، وضعیت آن از نو ساخته می‌شود */}
        <div className="ad-page" key={view.n}>
          {view.page === 'dashboard' && <Dashboard {...props} />}
          {view.page === 'bookings' && <Requests {...props} items={admin.bookings} focus={view.focus?.id} bookings />}
          {view.page === 'customers' && <Customers {...props} />}
          {view.page === 'services' && <Catalog {...props} kind="services" list={admin.services} />}
          {view.page === 'courses' && <Courses {...props} />}
          {view.page === 'payments' && <Payments {...props} />}
          {view.page === 'reports' && <Reports {...props} />}
          {view.page === 'staff' && <><Catalog {...props} kind="staff" list={admin.staff} /><Hours {...props} /></>}
          {view.page === 'settings' && <Settings {...props} logout={logout} />}
          {view.page === 'messages' && <Messages {...props} />}
        </div>
      </div>

      <aside className={menu ? 'ad-side open' : 'ad-side'}>
        <div className="logo"><Icon name="lotus" />Nailora<small>Nail Salon &amp; Academy</small></div>
        <div className="ad-nav">
          {MENU.map((k) => (
            <button type="button" key={k} aria-current={view.page === k ? 'page' : undefined} onClick={() => go(k)}>
              <Icon name={PAGES[k][3]} />{PAGES[k][0]}
            </button>
          ))}
        </div>
        <div className="me">
          <span className="avatar">{admin.me.name.slice(0, 1)}</span>
          <div><b>{admin.me.name}</b><small>مدیر کل</small></div>
        </div>
        <button type="button" className="out" onClick={logout}><Icon name="logout" />خروج</button>
      </aside>
      {menu && <button type="button" className="veil" aria-label="بستن منو" onClick={() => setMenu(false)} />}

      <div className="ad-bottom">
        {[['dashboard', 'خانه', 'home'], ['messages', 'پیام‌ها', 'chat'], ['settings', 'تنظیمات', 'gear']].map(([k, text, icon]) => (
          <button type="button" key={k} aria-current={view.page === k ? 'page' : undefined} onClick={() => go(k)}><Icon name={icon} />{text}</button>
        ))}
      </div>
      {toast && <div className={toast.bad ? 'toast show bad' : 'toast show'} role="status">{toast.text}</div>}
    </div>
  );
}
