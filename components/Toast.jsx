'use client';
import { useEffect, useState } from 'react';

export default function Toast() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let timer;
    const onClick = (e) => {
      if (!e.target.closest('[data-soon]')) return;
      e.preventDefault();
      setShow(true);
      clearTimeout(timer);
      timer = setTimeout(() => setShow(false), 2000);
    };
    document.addEventListener('click', onClick);
    return () => {
      document.removeEventListener('click', onClick);
      clearTimeout(timer);
    };
  }, []);
  return <div className={show ? 'toast show' : 'toast'} role="status">این بخش در مرحله بعد ساخته می‌شود</div>;
}
