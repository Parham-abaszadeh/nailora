'use client';
import { useState } from 'react';

export default function Header() {
  const [open, setOpen] = useState(false);
  return (
    <>
<header>
<button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="menu" aria-label="منو">☰</button>
<a className="btn" href="#" data-soon><svg><use href="#cal"/></svg>رزرو نوبت</a>
<a className="s" href="#" data-soon aria-label="جستجو" style={{fontSize:'20px'}}><svg><use href="#search"/></svg></a>
<nav className={open ? 'open' : ''} onClick={() => setOpen(false)}><a className="on" href="#">صفحه اصلی</a><a href="#services">خدمات</a><a href="#" data-soon>دوره‌ها</a><a href="#" data-soon>درباره ما</a><a href="#" data-soon>تماس با ما</a></nav>
<div className="logo"><svg><use href="#lotus"/></svg>Nailora<small>Nail Salon &amp; Academy</small></div>
</header>
    </>
  );
}
