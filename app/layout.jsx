import '@fontsource-variable/vazirmatn';
import '@fontsource/cormorant-garamond/600.css';
import './globals.css';

export const metadata = {
  title: 'سالن ناخن نایلورا',
  description: 'رزرو کاشت و ترمیم ناخن و ثبت نام دوره‌های آموزشی',
};

export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }) {
  return (
    <html lang="fa" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
