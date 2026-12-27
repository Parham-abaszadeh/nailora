export default function Cards() {
  return (
    <section className="cards">
      <article className="card salon">
        <img src="/images/salon.webp" alt="فضای سالن نایلورا" />
        <div>
          <h3>معرفی سالن و خدمات</h3>
          <p>با ما بیشتر آشنا شوید</p>
          <a className="btn ghost" href="#" data-soon>مشاهده بیشتر ←</a>
        </div>
      </article>
      <article className="card tools">
        <img src="/images/tools.webp" alt="ابزار کاشت ناخن" />
        <div>
          <h3>ثبت نام دوره‌های آموزشی</h3>
          <p>از مبتدی تا حرفه‌ای، با مدرک معتبر</p>
          <a className="btn" href="#" data-open="course">ثبت نام دوره ←</a>
        </div>
      </article>
    </section>
  );
}
