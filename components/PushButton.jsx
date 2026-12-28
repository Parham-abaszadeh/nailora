'use client';
import { useEffect, useState } from 'react';
import { api } from '../lib/client';

export async function currentSubscription() {
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    return (await reg?.pushManager.getSubscription()) ?? null;
  } catch { return null; }
}
const toBytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export default function PushButton() {
  const [on, setOn] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    currentSubscription().then(async (sub) => {
      if (!sub || Notification.permission !== 'granted') return;
      await api({ action: 'subscribe', sub });
      setOn(true);
    }).catch(() => {});
  }, []);

  const enable = async () => {
    if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) {
      return setMessage('در آیفون: دکمه Share و سپس Add to Home Screen را بزنید، سایت را از آیکن جدید باز کنید، وارد شوید و از «نوبت‌های من» اعلان را فعال کنید.');
    }
    try {
      if ((await Notification.requestPermission()) !== 'granted') return setMessage('اجازه اعلان داده نشد. آن را از تنظیمات فعال کنید.');
      await navigator.serviceWorker.register('/sw.js');
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) });
      await api({ action: 'subscribe', sub });
      setOn(true);
    } catch (e) {
      console.error(e);
      setMessage('اعلان فعال نشد. دوباره تلاش کنید.');
    }
  };

  if (on) return <p className="hint">اعلان‌ها روی این دستگاه فعال است ✓</p>;
  return (
    <>
      <button type="button" className="main dark" onClick={enable}>فعال‌کردن اعلان تأیید</button>
      {message && <p className="hint" role="status">{message}</p>}
    </>
  );
}
