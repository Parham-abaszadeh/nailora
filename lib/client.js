'use client';
import { useEffect, useSyncExternalStore } from 'react';

const empty = { services: [], courses: [], hours: Array(7).fill(''), closed: [], salon: {}, cap: 1, taken: {}, seats: {}, mine: [], notes: [], user: null, admin: null, ready: false, error: '' };
const OFFLINE = 'ارتباط با سرور برقرار نشد. اینترنت را بررسی کنید';
let db = empty;
const subs = new Set();
const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
export const getDb = () => db;
export async function load() {
  try {
    const r = await fetch('/api', { cache: 'no-store' });
    const j = await r.json();
    db = r.ok ? { ...j, ready: true, error: '' } : { ...db, ready: true, error: j.error || OFFLINE };
  } catch {
    db = { ...db, ready: true, error: OFFLINE };
  }
  subs.forEach((f) => f());
}
// تعداد درخواست‌های در جریان، برای نوار لودینگ بالای صفحه
let pending = 0;
const watchers = new Set();
const work = (n) => { pending += n; watchers.forEach((f) => f()); };
export const usePending = () => useSyncExternalStore((f) => { watchers.add(f); return () => watchers.delete(f); }, () => pending > 0, () => false);

export async function api(action, data) {
  let r, j;
  // علامت‌زدن اعلان‌ها پس‌زمینه است و لودینگ نمی‌خواهد
  const quiet = action === 'read';
  if (!quiet) work(1);
  try {
    try {
      r = await fetch('/api', { method: 'POST', body: JSON.stringify({ ...data, action }) });
      j = await r.json();
    } catch {
      throw new Error(OFFLINE);
    }
    await load();
    if (!r.ok) throw Object.assign(new Error(j.error), { code: j.code, field: j.field, expiresIn: j.expiresIn, resendIn: j.resendIn });
    return j;
  } finally {
    if (!quiet) work(-1);
  }
}
// هر ۱۵ ثانیه تازه می‌شود تا اعلان‌ها برسند (یک تایمر مشترک برای همه‌ی بخش‌ها)
let users = 0, timer;
export function useDb() {
  const s = useSyncExternalStore(subscribe, getDb, () => empty);
  useEffect(() => {
    if (!users++) { load(); timer = setInterval(load, 15000); }
    return () => { if (!--users) clearInterval(timer); };
  }, []);
  return [s, s.user];
}
