'use client';
import { useState } from 'react';
import { AccountButton } from './Modals';

export default function Header() {
  const [open, setOpen] = useState(false);
  return (
    <>
<header>
<button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="menu" aria-label="منو">☰</button>
<a className="btn" href="#" data-open="book"><svg><use href="#cal"/></svg>رزرو نوبت</a>
<AccountButton />
<nav className={open ? 'open' : ''} onClick={() => setOpen(false)}><a className="on" href="#">صفحه اصلی</a><a href="#services">خدمات</a><a href="#" data-open="course">دوره‌ها</a><a href="#about">درباره ما</a><a href="#contact">تماس با ما</a></nav>
<div className="logo"><svg><use href="#lotus"/></svg>Nailora<small>Nail Salon &amp; Academy</small></div>
</header>
    </>
  );
}
