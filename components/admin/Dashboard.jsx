'use client';
import { useState } from 'react';
import { faDate, lastMonths, monthOf, money } from '../../lib/data';
import { Icon, Spark, AreaChart, fa, compact } from './ui';

// آمار فقط از داده‌های واقعی سالن ساخته می‌شود
export function stats(admin) {
  const months = lastMonths(6);
  const per = (list, when, value = () => 1) => months.map((m) => list.filter((x) => monthOf(when(x)) === m.key).reduce((s, x) => s + value(x), 0));
  const bookings = admin.bookings.filter((b) => !['canceled', 'rejected'].includes(b.status));
  const students = admin.enrolls.filter((e) => e.status === 'approved');
  const created = (x) => x.createdAt || x.day;
  return {
    months,
    revenue: per(admin.payments, (p) => p.at, (p) => p.amount),
    bookings: per(bookings, created),
    students: per(students, created),
    customers: per(admin.customers, (c) => c.createdAt),
    totals: { bookings: bookings.length, students: new Set(students.map((e) => e.uid || e.phone)).size, customers: admin.customers.length },
  };
}

function Stat({ icon, title, value, unit, series, onClick }) {
  const now = series.at(-1), before = series.at(-2);
  const change = before ? Math.round(((now - before) / before) * 100) : null;
  return (
    <button type="button" className="card-ad stat" onClick={onClick}>
      <Icon name={icon} />
      <span>{title}</span>
      <b>{value}</b>
      <small>{unit}</small>
      <div>
        {change === null ? <em>{now ? 'این ماه' : ''}</em> : <em className={change < 0 ? 'down' : 'up'}>{change < 0 ? '↓' : '↑'} {fa(Math.abs(change))}٪</em>}
        <Spark values={series} />
      </div>
    </button>
  );
}

export default function Dashboard({ admin, db, go }) {
  const [metric, setMetric] = useState('revenue');
  const s = stats(admin);
  const first = admin.me.name.split(' ')[0];
  const pending = [...admin.bookings.map((x) => ({ ...x, page: 'bookings' })), ...admin.enrolls.map((x) => ({ ...x, page: 'courses' }))]
    .filter((x) => x.status === 'pending')
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  // مراحل لازم برای فعال شدن سایت
  const setup = [
    [admin.services.some((x) => x.active), 'ثبت خدمات با قیمت و تصویر', 'services'],
    [db.hours.some(Boolean), 'تعیین ساعت کاری', 'staff'],
    [admin.courses.some((x) => x.active), 'ثبت دوره‌های آموزشی', 'courses'],
    [Boolean(db.salon.phone || db.salon.address), 'اطلاعات تماس و معرفی سالن', 'settings'],
  ];
  return (
    <>
      <div className="welcome">
        <div>
          <h2>سلام {first} جان 👋</h2>
          <p>به پنل مدیریت نایلورا خوش اومدی!</p>
        </div>
        <img src="/images/hand.webp" alt="" />
      </div>
      {setup.some(([done]) => !done) && (
        <div className="card-ad setup">
          <h3>برای شروع، این موارد را کامل کنید</h3>
          <p>تا خدمات و ساعت کاری ثبت نشود، مشتری نمی‌تواند نوبت بگیرد.</p>
          <div>
            {setup.map(([done, text, page]) => (
              <button type="button" key={text} className={done ? 'done' : ''} onClick={() => go(page)}>{done ? '✓' : '○'} {text}</button>
            ))}
          </div>
        </div>
      )}
      <div className="stats">
        <Stat icon="users" title="مشتریان" value={fa(s.totals.customers)} unit="نفر" series={s.customers} onClick={() => go('customers')} />
        <Stat icon="cap" title="هنرجویان دوره‌ها" value={fa(s.totals.students)} unit="نفر" series={s.students} onClick={() => go('courses', { tab: 'students' })} />
        <Stat icon="calendar" title="کل رزروها" value={fa(s.totals.bookings)} unit="نوبت" series={s.bookings} onClick={() => go('bookings')} />
        <Stat icon="wallet" title="درآمد این ماه" value={fa(s.revenue.at(-1))} unit="تومان" series={s.revenue} onClick={() => go('payments')} />
      </div>
      <div className="split">
        <div className="card-ad">
          <div className="head"><h3>درخواست‌های در انتظار بررسی</h3>{pending.length > 0 && <button type="button" className="link" onClick={() => go('bookings')}>مشاهده همه</button>}</div>
          {pending.slice(0, 4).map((x) => (
            <div className="req" key={x.id}>
              <span className="round"><Icon name={x.page === 'courses' ? 'cap' : 'nail'} /></span>
              <p><b>{x.title} — {x.name}</b><small>{x.createdAt ? faDate(x.createdAt) : ''} · {money(x.price)}</small></p>
              <button type="button" className="soft" onClick={() => go(x.page, { id: x.id, tab: 'students' })}>بررسی</button>
            </div>
          ))}
          {!pending.length && <p className="hint">درخواست تازه‌ای نیست ✨</p>}
        </div>
        <div className="card-ad">
          <div className="head">
            <h3>نمودار عملکرد ماهانه</h3>
            <select value={metric} onChange={(e) => setMetric(e.target.value)} aria-label="نوع نمودار">
              <option value="revenue">درآمد</option>
              <option value="bookings">رزروها</option>
              <option value="customers">مشتریان جدید</option>
            </select>
          </div>
          <AreaChart labels={s.months.map((m) => m.name)} values={s[metric]} format={compact} />
        </div>
      </div>
    </>
  );
}
