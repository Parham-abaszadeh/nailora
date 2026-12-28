'use client';
import { useEffect, useSyncExternalStore } from 'react';

const empty = { user: null, bookings: [], courses: [], taken: [] };
let cache = empty;
let started = false;
const listeners = new Set();

export async function api(body, query = '') {
  const res = await fetch('/api' + query, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'خطا در ارتباط با سرور');
  return data;
}
export const getDb = () => cache;
export const refresh = () => api().then((data) => { cache = data; listeners.forEach((l) => l()); }).catch(() => {});
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };

export function useDb() {
  const db = useSyncExternalStore(subscribe, getDb, () => empty);
  useEffect(() => { if (!started) { started = true; refresh(); } }, []);
  return [db, db.user];
}
