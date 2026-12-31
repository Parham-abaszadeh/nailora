'use client';
// اجزای مشترک پنل مدیر
import { useEffect, useRef, useState } from 'react';
import { money, methods, status, toFa, weekdays } from '../../lib/data';

const paths = {
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5M8 14h2m4 0h2M8 17h2m4 0h2',
  users: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-7 7-7s7 3 7 7M16 4a4 4 0 010 7M18 14c3 1 4 4 4 7',
  bag: 'M5 8h14l-1 13H6zM9 8V6a3 3 0 016 0v2',
  cap: 'M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5M22 9v6',
  wallet: 'M3 7h17v13H3zM3 7l13-4v4M15 11.500h5v4h-5z',
  chart: 'M4 21h17M6 17v-5h3v5M11 17V8h3v9M16 17V4h3v13',
  team: 'M12 11a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.500-7 8-7s8 3 8 7z',
  gear: 'M12 15a3 3 0 100-6 3 3 0 000 6zM10 3h4l.500 3 2 1 2.500-1 2 3.500-2 2v1l2 2-2 3.500-2.500-1-2 1-.500 3h-4l-.500-3-2-1-2.500 1-2-3.500 2-2v-1l-2-2 2-3.500 2.500 1 2-1z',
  bell: 'M6 17v-6a6 6 0 0112 0v6l2 2H4zM10 21h4',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM16 16l5 5',
  logout: 'M14 4H5v16h9M10 12h11M17 8l4 4-4 4',
  menu: 'M4 7h16M4 12h16M4 17h16',
  chat: 'M4 5h16v12H9l-5 4z',
  lotus: 'M12 4c4 4 4 10 0 15-4-5-4-11 0-15zM12 19C6 19 3 15 3 9c5 1 8 4 9 10zm0 0c6 0 9-4 9-10-5 1-8 4-9 10z',
  nail: 'M7 21V9c0-8 10-8 10 0v12M9 13V9c0-5 6-5 6 0v4c-2 1-4 1-6 0',
};
export const Icon = ({ name }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name]} /></svg>;
export const fa = (n) => Number(n || 0).toLocaleString('fa-IR');
export const compact = (n) => new Intl.NumberFormat('fa-IR', { notation: 'compact' }).format(n);

export const paidOf = (admin, id) => admin.payments.filter((p) => p.ref === id).reduce((sum, p) => sum + p.amount, 0);
export const Status = ({ value }) => <span className={`tag ${value}`}>{status[value]}</span>;
export const PayTag = ({ paid, price }) => (paid >= price ? <span className="tag approved">تسویه شده</span> : paid > 0 ? <span className="tag pending">بیعانه {money(paid)}</span> : <span className="tag">پرداخت نشده</span>);
export const Empty = ({ children, action }) => <div className="card-ad empty"><Icon name="nail" /><p>{children}</p>{action}</div>;

export function Dialog({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => { if (!ref.current.open) ref.current.showModal(); }, []);
  return (
    <dialog ref={ref} className="modal" onClose={onClose}>
      <div className="mh"><h3>{title}</h3><button type="button" onClick={onClose} aria-label="بستن">✕</button></div>
      {children}
    </dialog>
  );
}

// کوچک کردن تصویر در مرورگر قبل از ارسال (حداکثر ۹۰۰ پیکسل)
async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('این فایل تصویر قابل خواندن نیست')); i.src = url; });
    const k = Math.min(1, 900 / Math.max(img.width, img.height));
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
    const g = canvas.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.drawImage(img, 0, 0, canvas.width, canvas.height);
    const type = canvas.toDataURL('image/webp').startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';
    for (let quality = 0.85; quality > 0.2; quality -= 0.15) {
      const out = canvas.toDataURL(type, quality);
      if (out.length < 500_000) return out;
    }
    throw new Error('تصویر خیلی بزرگ است');
  } finally {
    URL.revokeObjectURL(url);
  }
}

// فرم افزودن و ویرایش
export function EditForm({ title, fields, initial, image, onSave, onClose }) {
  const [v, setV] = useState(initial);
  const [img, setImg] = useState({ data: '', removed: false });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k, value) => { setV((old) => ({ ...old, [k]: value })); setError(null); };
  const src = img.data || (!img.removed && v.image ? `/api/image/${v.image}` : '');
  const pick = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try { setImg({ data: await shrink(file), removed: false }); setError(null); } catch (x) { setError(x); }
  };
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try { await onSave(v, img); onClose(); } catch (x) { setError(x); setBusy(false); }
  };
  return (
    <Dialog title={title} onClose={onClose}>
      <form className="mb" onSubmit={submit} noValidate>
        {image && (
          <div className="upload">
            <label>
              {src ? <img src={src} alt="" /> : <span><Icon name="nail" />انتخاب تصویر</span>}
              <input type="file" accept="image/*" onChange={pick} />
            </label>
            {src && <button type="button" className="link" onClick={() => setImg({ data: '', removed: true })}>حذف تصویر</button>}
          </div>
        )}
        {fields.map(({ k, label, type, placeholder, options }) => (
          <div key={k} className="field">
            {type !== 'check' && <span>{label}</span>}
            {type === 'textarea' ? <textarea aria-label={label} name={k} rows={3} value={v[k] ?? ''} placeholder={placeholder} onChange={(e) => set(k, e.target.value)} />
              : type === 'select' ? <select aria-label={label} name={k} value={v[k]} onChange={(e) => set(k, e.target.value)}>{Object.entries(options).map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select>
                : type === 'days' ? (
                  <div className="pills">
                    {[6, 0, 1, 2, 3, 4, 5].map((d) => <button type="button" key={d} aria-pressed={v[k].includes(d)} onClick={() => set(k, v[k].includes(d) ? v[k].filter((x) => x !== d) : [...v[k], d])}>{weekdays[d]}</button>)}
                  </div>
                )
                  : type === 'check' ? <label className="check-line"><input type="checkbox" checked={v[k]} onChange={(e) => set(k, e.target.checked)} />{label}</label>
                    : <input aria-label={label} name={k} inputMode={type === 'number' ? 'numeric' : undefined} value={v[k] ?? ''} placeholder={placeholder} onChange={(e) => set(k, e.target.value)} />}
            {type === 'number' && Number(v[k]) >= 1000 && <small>{toFa(Number(v[k]).toLocaleString('en-US'))} تومان</small>}
          </div>
        ))}
        {error && <p className="err" role="alert">{error.message}</p>}
        <button className="main" disabled={busy}>{busy ? <><i className="spinner" />در حال ذخیره…</> : 'ذخیره'}</button>
      </form>
    </Dialog>
  );
}

export const PayDialog = ({ item, paid, onClose, api }) => (
  <EditForm
    title={`ثبت پرداخت — ${item.name}`}
    initial={{ amount: item.price - paid, method: 'card' }}
    fields={[{ k: 'amount', label: `مبلغ دریافتی (باقی‌مانده: ${money(item.price - paid)})`, type: 'number' }, { k: 'method', label: 'روش پرداخت', type: 'select', options: methods }]}
    onSave={(v) => api('addPayment', { ref: item.id, ...v })}
    onClose={onClose}
  />
);

// ---------- نمودارها ----------
const curve = (pts) => pts.reduce((d, [x, y], i) => { if (!i) return `M${x} ${y}`; const [px, py] = pts[i - 1]; const mx = (px + x) / 2; return `${d}C${mx} ${py} ${mx} ${y} ${x} ${y}`; }, '');

export function Spark({ values }) {
  const max = Math.max(...values, 1);
  const pts = values.map((v, i) => [(i * 100) / (values.length - 1), 28 - (v / max) * 24]);
  return <svg className="spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path d={curve(pts)} fill="none" stroke="#d9437c" strokeWidth="1.5" vectorEffect="non-scaling-stroke" /></svg>;
}

export function AreaChart({ labels, values, format = compact }) {
  const max = Math.max(...values, 1);
  const pts = values.map((v, i) => [78 + (i * 362) / Math.max(1, values.length - 1), 170 - (v / max) * 148]);
  return (
    <div className="chart" dir="ltr">
      <svg viewBox="0 0 460 200" role="img" aria-label={labels.map((l, i) => `${l}: ${values[i]}`).join('، ')}>
        <defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#d9437c" stopOpacity=".28" /><stop offset="1" stopColor="#d9437c" stopOpacity="0" /></linearGradient></defs>
        {[0, 0.5, 1].map((t) => (
          <g key={t}>
            <line x1="78" x2="440" y1={170 - t * 148} y2={170 - t * 148} stroke="#efd3df" />
            <text x="68" y={174 - t * 148} textAnchor="end" fontSize="11" fill="#7d6a75" stroke="none">{format(t === 0 ? 0 : max * t)}</text>
          </g>
        ))}
        <path d={`${curve(pts)}L440 170L78 170Z`} fill="url(#area)" stroke="none" />
        <path d={curve(pts)} fill="none" stroke="#b83b6a" strokeWidth="2" />
        {pts.map(([x, y], i) => (
          <g key={labels[i]}>
            <circle cx={x} cy={y} r="4" fill="#b83b6a" stroke="#fff"><title>{`${labels[i]}: ${fa(values[i])}`}</title></circle>
            <text x={x} y="192" textAnchor="middle" fontSize="12" fill="#5c4752" stroke="none">{labels[i]}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function Bars({ rows, format = fa }) {
  const max = Math.max(...rows.map((r) => r[1]), 1);
  if (!rows.length) return <p className="hint">هنوز داده‌ای ثبت نشده است.</p>;
  return rows.map(([name, value]) => (
    <div className="bar" key={name}><span>{name}</span><b>{format(value)}</b><i style={{ width: `${(value / max) * 100}%` }} /></div>
  ));
}
