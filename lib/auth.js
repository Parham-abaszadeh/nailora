import { cookies } from 'next/headers';
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export function same(a, b) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
export const hash = (pass, salt = randomBytes(16).toString('hex')) => `${salt}:${scryptSync(pass, salt, 64).toString('hex')}`;
export const verify = (pass, stored) => same(hash(pass, stored.split(':')[0]), stored);

function sign(value) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters');
  return createHmac('sha256', secret).update(value).digest('base64url');
}
export async function setSession(kind, id) {
  const maxAge = 60 * 60 * 24 * 7;
  const body = Buffer.from(JSON.stringify([kind, id, Date.now() + maxAge * 1000])).toString('base64url');
  (await cookies()).set(kind, `${body}.${sign(body)}`, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge });
}
export async function getSession(kind) {
  const [body, mac] = ((await cookies()).get(kind)?.value || '').split('.');
  if (!mac || !same(mac, sign(body))) return null;
  const [k, id, expires] = JSON.parse(Buffer.from(body, 'base64url'));
  return k === kind && expires > Date.now() ? id : null;
}
