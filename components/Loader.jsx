// لودینگ برند نایلورا: گل نیلوفر وسط حلقه چرخان
export default function Loader({ text = 'در حال بارگذاری…', overlay, page }) {
  return (
    <div className={overlay ? 'loader overlay' : page ? 'loader full' : 'loader'} role="status">
      <span className="bloom">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4c4 4 4 10 0 15-4-5-4-11 0-15zM12 19C6 19 3 15 3 9c5 1 8 4 9 10zm0 0c6 0 9-4 9-10-5 1-8 4-9 10z" /></svg>
      </span>
      <p>{text}</p>
    </div>
  );
}
