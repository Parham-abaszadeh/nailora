'use client';
import { useDb } from '../lib/client';

const text = 'نایلورا سالن تخصصی ناخن و آکادمی آموزش است. با رعایت کامل بهداشت و مواد باکیفیت، خدمات کاشت، ترمیم و طراحی ناخن را ارائه می‌کنیم و در دوره‌های آموزشی، کار را از پایه تا حرفه‌ای همراه شما هستیم.';
const points = [['shield', 'بهداشت کامل', 'ابزار ضدعفونی‌شده برای هر مشتری'], ['gem', 'مواد باکیفیت', 'ماندگاری بالا و سلامت ناخن'], ['cap', 'آموزش حرفه‌ای', 'دوره‌های عملی با ظرفیت محدود']];

export default function About() {
  const [db] = useDb();
  return (
    <section id="about" className="about">
      <img src="/images/salon.webp" alt="فضای سالن نایلورا" loading="lazy" />
      <div>
        <h2><span>✦</span>معرفی سالن</h2>
        <p>{db.salon.about || text}</p>
        <ul>
          {points.map(([icon, title, sub]) => (
            <li key={title}><svg><use href={`#${icon}`} /></svg><span><b>{title}</b><small>{sub}</small></span></li>
          ))}
        </ul>
      </div>
    </section>
  );
}
