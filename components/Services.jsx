'use client';
import { useDb } from '../lib/client';
import { money } from '../lib/data';
import Loader from './Loader';

export default function Services() {
  const [db] = useDb();
  return (
    <section id="services">
      <h2><span>✦</span>خدمات ما</h2>
      {!db.ready && <Loader text="در حال دریافت خدمات…" />}
      {db.ready && !db.services.length && <p className="hint soon">لیست خدمات به‌زودی اضافه می‌شود.</p>}
      {db.services.length > 0 && (
        <ul>
          {db.services.map((s) => (
            <li key={s.id}>
              {s.image ? <img src={`/api/image/${s.image}`} alt={s.name} loading="lazy" /> : <i><svg><use href="#nail" /></svg></i>}
              <h3>{s.name}</h3>
              <p>{s.desc}</p>
              <span>{s.minutes.toLocaleString('fa-IR')} دقیقه</span>
              <b>{money(s.price)}</b>
              <a className="btn" href="#" data-open="book">رزرو نوبت</a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
