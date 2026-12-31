'use client';
// خدمات، دوره‌ها و هنرجویان، کارکنان و ساعت کاری
import { useState } from 'react';
import { money, label, upcoming, weekdays, toFa, faDate } from '../../lib/data';
import { latin } from '../../lib/validate';
import { Icon, EditForm, PayDialog, PayTag, Status, Empty, paidOf, fa } from './ui';

// ---------- لیست درخواست‌ها (نوبت یا ثبت‌نام دوره) ----------
export function Requests({ admin, items, act, api, focus, bookings }) {
  const [filter, setFilter] = useState('');
  const [query, setQuery] = useState('');
  const [pay, setPay] = useState(null);
  const [only, setOnly] = useState(focus || '');
  const key = (x) => (x.day ? `${x.day} ${latin(x.time)}` : x.createdAt || '');
  const rows = items
    .filter((x) => (only ? x.id === only : (!filter || x.status === filter) && `${x.name} ${x.phone} ${x.title}`.includes(query)))
    .sort((a, b) => key(b).localeCompare(key(a)));
  return (
    <>
      <div className="filters">
        <input placeholder="جستجوی نام، موبایل یا عنوان" value={query} onChange={(e) => { setQuery(e.target.value); setOnly(''); }} />
        <div className="pills">
          {[['', 'همه'], ['pending', 'در انتظار'], ['approved', 'تأیید شده'], ['rejected', 'رد شده'], ['canceled', 'لغو شده']].map(([k, text]) => (
            <button type="button" key={k} aria-pressed={!only && filter === k} onClick={() => { setFilter(k); setOnly(''); }}>{text}</button>
          ))}
        </div>
      </div>
      {rows.map((x) => {
        const paid = paidOf(admin, x.id);
        const open = ['pending', 'approved'].includes(x.status);
        return (
          <div className="card-ad item" key={x.id}>
            <span className="round"><Icon name={bookings ? 'calendar' : 'cap'} /></span>
            <div className="who">
              <b>{x.name}</b>
              <a href={`tel:${x.phone}`} dir="ltr">{toFa(x.phone)}</a>
            </div>
            <div className="what">
              <b>{x.title}</b>
              <small>{x.day ? `${label(x.day)}، ساعت ${x.time}` : `ثبت: ${faDate(x.createdAt)}`} · {money(x.price)}</small>
            </div>
            <div className="tags"><Status value={x.status} />{open && <PayTag paid={paid} price={x.price} />}</div>
            <div className="ops">
              {bookings && open && admin.staff.length > 0 && (
                <select value={x.staffId || ''} aria-label="کارمند" onChange={(e) => act('assign', { id: x.id, staffId: e.target.value }, 'کارمند تعیین شد')}>
                  <option value="">بدون کارمند</option>
                  {admin.staff.filter((p) => p.active || p.id === x.staffId).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              )}
              {x.status === 'pending' && <button type="button" className="solid" onClick={() => act('status', { id: x.id, status: 'approved' }, 'تأیید شد')}>تأیید</button>}
              {open && paid < x.price && <button type="button" className="soft" onClick={() => setPay(x)}>ثبت پرداخت</button>}
              {open && <button type="button" className="plain" onClick={() => confirm('این درخواست رد شود؟') && act('status', { id: x.id, status: 'rejected' }, 'رد شد')}>رد</button>}
            </div>
          </div>
        );
      })}
      {!rows.length && <Empty>موردی برای نمایش نیست.</Empty>}
      {pay && <PayDialog item={pay} paid={paidOf(admin, pay.id)} api={api} onClose={() => setPay(null)} />}
    </>
  );
}

// ---------- کارت‌های خدمات / دوره‌ها / کارکنان ----------
const FORMS = {
  services: {
    add: 'افزودن خدمت', image: true, empty: 'هنوز خدمتی ثبت نشده است. اولین خدمت سالن را اضافه کنید.',
    blank: { name: '', price: '', minutes: '60', desc: '', active: true },
    fields: [
      { k: 'name', label: 'نام خدمت', placeholder: 'مثلاً کاشت ناخن' },
      { k: 'price', label: 'قیمت (تومان)', type: 'number' },
      { k: 'minutes', label: 'مدت زمان (دقیقه)', type: 'number' },
      { k: 'desc', label: 'توضیح خدمت', type: 'textarea', placeholder: 'چه کاری انجام می‌شود، ماندگاری و…' },
      { k: 'active', label: 'نمایش در سایت و امکان رزرو', type: 'check' },
    ],
  },
  courses: {
    add: 'افزودن دوره', image: true, empty: 'هنوز دوره‌ای ثبت نشده است.',
    blank: { name: '', price: '', sessions: '', capacity: '', start: '', info: '', active: true },
    fields: [
      { k: 'name', label: 'عنوان دوره' },
      { k: 'price', label: 'هزینه دوره (تومان)', type: 'number' },
      { k: 'sessions', label: 'تعداد جلسات', type: 'number' },
      { k: 'capacity', label: 'ظرفیت (نفر)', type: 'number' },
      { k: 'start', label: 'تاریخ شروع', placeholder: 'مثلاً ۱۵ دی' },
      { k: 'info', label: 'سرفصل و توضیحات', type: 'textarea' },
      { k: 'active', label: 'ثبت‌نام باز است (نمایش در سایت)', type: 'check' },
    ],
  },
  staff: {
    add: 'افزودن کارمند', image: false, empty: 'هنوز کارمندی ثبت نشده است.',
    blank: { name: '', role: '', phone: '', days: [6, 0, 1, 2, 3], active: true },
    fields: [
      { k: 'name', label: 'نام و نام خانوادگی' },
      { k: 'role', label: 'سمت', placeholder: 'مثلاً ناخن‌کار ارشد' },
      { k: 'phone', label: 'موبایل (اختیاری)' },
      { k: 'days', label: 'روزهای کاری', type: 'days' },
      { k: 'active', label: 'همکاری فعال است', type: 'check' },
    ],
  },
};

export function Catalog({ kind, list, admin, act, api }) {
  const form = FORMS[kind];
  const [edit, setEdit] = useState(null);
  const taken = (id) => admin.enrolls.filter((e) => e.courseId === id && ['pending', 'approved'].includes(e.status)).length;
  return (
    <>
      <div className="toolbar"><span>{fa(list.length)} مورد</span><button type="button" className="solid" onClick={() => setEdit(form.blank)}>＋ {form.add}</button></div>
      {!list.length && <Empty>{form.empty}</Empty>}
      <div className="grid">
        {list.map((x) => (
          <article className={x.active ? 'card-ad tile' : 'card-ad tile off'} key={x.id}>
            {form.image && (x.image ? <img src={`/api/image/${x.image}`} alt={x.name} /> : <div className="noimg"><Icon name={kind === 'courses' ? 'cap' : 'nail'} /></div>)}
            {!form.image && <span className="avatar">{x.name.slice(0, 1)}</span>}
            <h3>{x.name}</h3>
            {kind === 'services' && <><p>{x.desc}</p><small>{fa(x.minutes)} دقیقه</small><b>{money(x.price)}</b></>}
            {kind === 'courses' && <><p>{x.info}</p><small>{fa(x.sessions)} جلسه · شروع: {x.start}</small><small>{fa(taken(x.id))} از {fa(x.capacity)} نفر</small><meter max={x.capacity} value={taken(x.id)} /><b>{money(x.price)}</b></>}
            {kind === 'staff' && <><p>{x.role}</p>{x.phone && <a href={`tel:${x.phone}`} dir="ltr">{toFa(x.phone)}</a>}<small>{[...x.days].sort((a, b) => ((a + 1) % 7) - ((b + 1) % 7)).map((d) => weekdays[d]).join('، ') || 'بدون روز کاری'}</small><small>{fa(admin.bookings.filter((b) => b.staffId === x.id && b.status === 'approved').length)} نوبت تأییدشده</small></>}
            {!x.active && <span className="tag">غیرفعال</span>}
            <div className="ops">
              <button type="button" className="soft" onClick={() => setEdit(x)}>ویرایش</button>
              <button type="button" className="plain" onClick={() => confirm(`«${x.name}» حذف شود؟`) && act('deleteItem', { kind, id: x.id }, 'حذف شد')}>حذف</button>
            </div>
          </article>
        ))}
      </div>
      {edit && (
        <EditForm
          title={edit.id ? `ویرایش ${edit.name}` : form.add}
          fields={form.fields}
          initial={edit}
          image={form.image}
          onSave={(item, img) => api('saveItem', { kind, item, imageData: img.data || undefined, removeImage: img.removed })}
          onClose={() => setEdit(null)}
        />
      )}
    </>
  );
}

export function Courses({ admin, act, api, focus }) {
  const [tab, setTab] = useState(focus?.tab || 'courses');
  return (
    <>
      <div className="tabs two">
        <button type="button" aria-pressed={tab === 'courses'} onClick={() => setTab('courses')}>دوره‌ها</button>
        <button type="button" aria-pressed={tab === 'students'} onClick={() => setTab('students')}>هنرجویان ({fa(admin.enrolls.filter((e) => e.status === 'pending').length)} در انتظار)</button>
      </div>
      {tab === 'courses' ? <Catalog kind="courses" list={admin.courses} admin={admin} act={act} api={api} /> : <Requests admin={admin} items={admin.enrolls} act={act} api={api} focus={focus?.id} />}
    </>
  );
}

// ---------- ساعت کاری ----------
const parse = (day) => day.split(/[,،]/).map((t) => latin(t).trim()).filter(Boolean);
const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const toTime = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

export function Hours({ db, act }) {
  const [hours, setHours] = useState(() => db.hours.map(parse));
  const [closed, setClosed] = useState(db.closed);
  const [cap, setCap] = useState(db.cap);
  const [auto, setAuto] = useState({ from: '10:00', to: '19:00', step: 90 });
  const [add, setAdd] = useState({});
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const change = (fn, v) => { fn(v); setDirty(true); };
  const setDay = (i, list) => change(setHours, hours.map((h, j) => (j === i ? [...new Set(list)].sort() : h)));
  const generated = () => {
    const out = [];
    for (let m = toMin(auto.from); m < toMin(auto.to) && out.length < 40; m += Math.max(10, Number(auto.step) || 60)) out.push(toTime(m));
    return out;
  };
  const save = async () => {
    setBusy(true);
    if (await act('saveHours', { hours: hours.map((h) => h.join(',')), closed, cap }, 'ساعت کاری ذخیره شد')) setDirty(false);
    setBusy(false);
  };
  return (
    <div className="card-ad hours">
      <h3>ساعت کاری سالن</h3>
      <div className="auto">
        <span>ساخت خودکار: از</span>
        <input type="time" aria-label="از ساعت" value={auto.from} onChange={(e) => setAuto({ ...auto, from: e.target.value })} />
        <span>تا</span>
        <input type="time" aria-label="تا ساعت" value={auto.to} onChange={(e) => setAuto({ ...auto, to: e.target.value })} />
        <span>هر</span>
        <input inputMode="numeric" aria-label="فاصله به دقیقه" className="tiny" value={auto.step} onChange={(e) => setAuto({ ...auto, step: latin(e.target.value) })} />
        <span>دقیقه</span>
        <button type="button" className="soft" onClick={() => change(setHours, hours.map((h, i) => (i === 5 ? h : generated())))}>اعمال به شنبه تا پنجشنبه</button>
      </div>
      {[6, 0, 1, 2, 3, 4, 5].map((i) => (
        <div className="dayrow" key={i}>
          <b>{weekdays[i]}</b>
          <button type="button" className={hours[i].length ? 'switch on' : 'switch'} role="switch" aria-checked={hours[i].length > 0} aria-label={`${weekdays[i]} باز است`} onClick={() => setDay(i, hours[i].length ? [] : generated())} />
          <div className="times">
            {!hours[i].length && <small>تعطیل</small>}
            {hours[i].map((t) => <button type="button" key={t} className="time" title="حذف" onClick={() => setDay(i, hours[i].filter((x) => x !== t))}>{toFa(t)} ✕</button>)}
            {hours[i].length > 0 && (
              <span className="addtime">
                <input type="time" aria-label={`ساعت جدید ${weekdays[i]}`} value={add[i] || ''} onChange={(e) => setAdd({ ...add, [i]: e.target.value })} />
                <button type="button" className="soft" disabled={!add[i]} onClick={() => { setDay(i, [...hours[i], add[i]]); setAdd({ ...add, [i]: '' }); }}>＋</button>
              </span>
            )}
          </div>
        </div>
      ))}
      <label className="inline">تعداد رزرو هم‌زمان در هر ساعت <input inputMode="numeric" className="tiny" value={cap} onChange={(e) => change(setCap, latin(e.target.value))} /></label>
      <h3>تعطیلی‌های خاص</h3>
      <div className="pills">
        {upcoming(30).map((d) => <button type="button" key={d} aria-pressed={closed.includes(d)} onClick={() => change(setClosed, closed.includes(d) ? closed.filter((x) => x !== d) : [...closed, d])}>{label(d)}</button>)}
      </div>
      <div className="savebar">
        {dirty && <span>تغییرات ذخیره نشده</span>}
        <button type="button" className="solid" disabled={!dirty || busy} onClick={save}>{busy ? <><i className="spinner" />در حال ذخیره…</> : 'ذخیره ساعت کاری'}</button>
      </div>
    </div>
  );
}
