export default function Cards() {
  return (
    <>
<section className="cards">
<article className="card salon"><picture><source media="(max-width:760px)" srcSet="/images/polish.jpg" /><img src="/images/salon.jpg" alt="فضای سالن" /></picture><div><h3>معرفی سالن و خدمات</h3><p>با ما بیشتر آشنا شوید</p><a className="btn ghost" href="#" data-soon>مشاهده بیشتر ←</a></div></article>
<article className="card"><picture><img src="/images/brush.jpg" alt="ابزار کاشت ناخن" /></picture><div><h3>ثبت نام دوره‌های آموزشی</h3><p>از مبتدی تا حرفه‌ای، با مدرک معتبر</p><a className="btn" href="#" data-soon>ثبت نام دوره ←</a></div></article>
</section>
    </>
  );
}
