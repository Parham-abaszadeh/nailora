'use client';
import { useDb } from '../lib/client';
import { weekdays, toFa } from '../lib/data';

const year = new Intl.DateTimeFormat('fa-IR', { year: 'numeric', timeZone: 'Asia/Tehran' });
const hoursText = (day) => {
  const t = day.split(/[,،]/).map((x) => x.trim()).filter(Boolean);
  return t.length ? (t.length > 1 ? `${t[0]} تا ${t[t.length - 1]}` : t[0]) : 'تعطیل';
};

export default function Footer() {
  const [db] = useDb();
  const { address, phone, instagram, telegram, whatsapp } = db.salon;
  const open = db.hours.some(Boolean);
  return (
    <footer id="contact">
      <div className="cols">
        <div>
          <div className="logo"><svg><use href="#lotus" /></svg>Nailora<small>Nail Salon &amp; Academy</small></div>
          <p>زیبایی، اعتماد به نفس و تجربه‌ای متفاوت</p>
        </div>
        <div>
          <h4>دسترسی سریع</h4>
          <a href="#services">خدمات</a>
          <a href="#about">معرفی سالن</a>
          <a href="#" data-open="book">رزرو نوبت</a>
          <a href="#" data-open="course">دوره‌های آموزشی</a>
        </div>
        <div>
          <h4>تماس با ما</h4>
          {address && <p>{address}</p>}
          {phone && <a href={`tel:${phone.replace(/\s/g, '')}`} dir="ltr">{toFa(phone)}</a>}
          {instagram && <a href={`https://instagram.com/${instagram}`} target="_blank" rel="noopener noreferrer">اینستاگرام: <bdi>{instagram}</bdi></a>}
          {telegram && <a href={`https://t.me/${telegram}`} target="_blank" rel="noopener noreferrer">تلگرام: <bdi>{telegram}</bdi></a>}
          {whatsapp && <a href={`https://wa.me/98${whatsapp.slice(1)}`} target="_blank" rel="noopener noreferrer">واتساپ</a>}
          {!address && !phone && !instagram && !telegram && !whatsapp && <p>اطلاعات تماس به‌زودی اضافه می‌شود.</p>}
        </div>
        {open && (
          <div>
            <h4>ساعت کاری</h4>
            {[6, 0, 1, 2, 3, 4, 5].map((i) => <p key={i} className="day"><span>{weekdays[i]}</span><span>{hoursText(db.hours[i])}</span></p>)}
          </div>
        )}
      </div>
      <p className="copy">© {year.format(new Date())} نایلورا؛ همه حقوق محفوظ است.</p>
    </footer>
  );
}
