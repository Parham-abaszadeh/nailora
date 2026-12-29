'use client';
import { useEffect, useSyncExternalStore } from 'react';

const empty = { services: [], courses: [], hours: Array(7).fill(''), closed: [], cap: 1, taken: {}, seats: {}, mine: [], notes: [], user: null, admin: null };
let db = empty;
const subs = new Set();
const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
export const getDb = () => db;
export async function load() {
  try {
    const r = await fetch('/api', { cache: 'no-store' });
    if (r.ok) { db = await r.json(); subs.forEach((f) => f()); }
  } catch {}
}
export async function api(action, data) {
  const r = await fetch('/api', { method: 'POST', body: JSON.stringify({ ...data, action }) });
  const j = await r.json().catch(() => ({ error: 'خطا در ارتباط با سرور' }));
  await load();
  if (!r.ok) throw new Error(j.error);
}
// هر ۱۵ ثانیه تازه می‌شود تا اعلان‌ها برسند
export function useDb() {
  const s = useSyncExternalStore(subscribe, getDb, () => empty);
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, []);
  return [s, s.user];
}
