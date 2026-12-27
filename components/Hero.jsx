const bubbles = [[24, '18%', '4%'], [14, '12%', '46%'], [34, '30%', '2%'], [16, '70%', '42%']];

export default function Hero() {
  return (
    <section className="hero">
      <svg className="ribbon" viewBox="0 0 1440 800" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="g">
            <stop stopColor="#c3cbf5" /><stop offset=".5" stopColor="#fbd3e6" /><stop offset="1" stopColor="#f5a9cb" />
          </linearGradient>
        </defs>
        <path fill="url(#g)" d="M1440 0C1200 30 1470 230 1330 420S1400 680 1440 640zM1440 690C1230 620 1020 860 720 800H1440zM0 110C150 180 320 0 560 0H0z" />
      </svg>
      {bubbles.map(([s, top, left]) => (
        <i key={s} className="b" style={{ width: s, height: s, top, left }} />
      ))}
      <div className="text">
        <div className="eye">زیبایی، هنر، اعتماد به نفس</div>
        <h1>سالن ناخن <b>نایلورا</b></h1>
        <p>خدمات حرفه‌ای ناخن با جدیدترین متدها<br />و آموزش تخصصی در کنار شما هستیم.</p>
        <div className="acts">
          <a className="btn" href="#" data-open="book"><svg><use href="#cal" /></svg>رزرو نوبت</a>
          <a className="btn ghost" href="#" data-open="course"><svg><use href="#cap" /></svg>ثبت نام دوره‌ها</a>
        </div>
      </div>
      <div className="photo"><img src="/images/hand.webp" alt="طراحی ناخن صورتی" fetchPriority="high" /></div>
    </section>
  );
}
