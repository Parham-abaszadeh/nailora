// خدمات، دوره‌ها و ساعت‌ها را از همین‌جا ویرایش کنید
export const services = [
  ['خدمات ژلیش', '۶۰ دقیقه', '۴۵۰,۰۰۰ تومان'],
  ['خدمات مراقبتی', '۶۰ دقیقه', '۵۵۰,۰۰۰ تومان'],
  ['طراحی ناخن', '۴۵ دقیقه', '۳۸۰,۰۰۰ تومان'],
  ['مانیکور و پدیکور', '۷۵ دقیقه', '۶۲۰,۰۰۰ تومان'],
];
export const courses = [
  ['مسترکلاس صفر تا صد کاشت و ژل', '۱۲ جلسه عملی + مدرک معتبر — ۸,۵۰۰,۰۰۰ تومان'],
  ['دوره تخصصی مانیکور روسی و لمینت', '۴ جلسه فشرده عملی — ۴,۲۰۰,۰۰۰ تومان'],
];
export const times = ['۱۰:۰۰', '۱۱:۳۰', '۱۴:۰۰', '۱۵:۳۰', '۱۷:۰۰', '۱۸:۳۰'];

// شش روز کاری بعدی (جمعه تعطیل)
export function nextDays() {
  const format = new Intl.DateTimeFormat('fa-IR', { weekday: 'long', day: 'numeric', month: 'long' });
  const days = [];
  const date = new Date();
  while (days.length < 6) {
    date.setDate(date.getDate() + 1);
    if (date.getDay() !== 5) days.push({ key: date.toDateString(), label: format.format(date) });
  }
  return days;
}
