// Signed tokens for sign-in links and sessions. Pure (no Next.js imports) so tests can load it.
import { createHmac, timingSafeEqual } from 'node:crypto';

// The key behind sign-in links, sessions and saved emails. The fallback is public (it's in this file), so the live site
// must stop rather than use it: anyone could forge a sign-in.
export function pepper(env = process.env) {
  if (!env.EMAIL_PEPPER && env.VERCEL_ENV === 'production') throw new Error('EMAIL_PEPPER is not set.');
  return env.EMAIL_PEPPER || 'mallow-local';
}
const KEY = () => createHmac('sha256', pepper()).update('session-v1').digest();
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const sign = (p) => createHmac('sha256', KEY()).update(p).digest('base64url');
export const COOKIE = 'mallow_s';

export function seal(obj) { const p = b64(obj); return `${p}.${sign(p)}`; }
export function unseal(tok) {
  const [p, s] = String(tok ?? '').split('.');
  if (!p || !s) return null;
  const a = Buffer.from(sign(p)), b = Buffer.from(s);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try { const o = JSON.parse(Buffer.from(p, 'base64url').toString()); return o.exp > Date.now() ? o : null; } catch { return null; }
}
const norm = (e) => String(e ?? '').trim().toLowerCase();
export const mask = (e) => { const [u, d] = norm(e).split('@'); return `${u.slice(0, 2)}${'*'.repeat(Math.max(1, Math.min(4, u.length - 2)))}@${d}`; };


// Turns a login link into a session cookie value, or null if expired/forged.
export function sessionFromLink(t) {
  const o = unseal(t);
  return o?.k === 'login' ? seal({ k: 'session', h: o.h, m: o.m, exp: Date.now() + 60 * 864e5 }) : null;
}
