// Sign in with email, no password: we email a link that works for 15 minutes. Opening it sets a signed,
// httpOnly session cookie for 60 days. Like everywhere else, we keep only a keyed hash of the address,
// plus a masked version ("we***@gmail.com") to show who's signed in.
import { cookies } from 'next/headers';
import { seal, unseal, mask, COOKIE } from './session.js';
export { seal, unseal, mask, COOKIE, sessionFromLink } from './session.js';
import { store } from './store.js';
import { EMAIL_RE, emailHash, allowed } from './links.js';
import { sendMail, mailConfigured } from './mail.js';
import { SITE_URL } from './site.js';

const norm = (e) => String(e ?? '').trim().toLowerCase();

export async function startLogin(email, origin, visitor = 'x') {
  const e = norm(email);
  if (!EMAIL_RE.test(e)) return { ok: false, error: 'That email doesn’t look right.' };
  if (!mailConfigured()) return { ok: false, off: true, error: 'Sign-in emails aren’t switched on yet.' };
  if (!allowed([`login:${emailHash(e)}`, 4], [`lv:${visitor}`, 10])) return { ok: false, error: 'We just sent one. Check your inbox (and spam), or try again in an hour.' };
  const link = `${origin}/auth?t=${seal({ k: 'login', h: emailHash(e), m: mask(e), exp: Date.now() + 15 * 60e3 })}`;
  await sendMail({
    to: e, subject: 'Your Mallow sign-in link',
    text: `Tap to sign in to Mallow:\n${link}\n\nThe link works for 15 minutes. Didn't ask for this? Ignore it.`,
    html: `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto;color:#2B1A22"><img src="${SITE_URL}/logo-email.png?v=4" alt="Mallow" width="180" style="display:block;margin:0 0 8px"><p>Tap to sign in. The link works for 15 minutes.</p><p><a href="${link}" style="display:inline-block;background:#C84267;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none">Sign in to Mallow</a></p><p style="color:#7a6a70;font-size:13px">Didn't ask for this? You can ignore it.</p></div>`,
  });
  return { ok: true };
}

export async function currentUser() {
  const o = unseal((await cookies()).get(COOKIE)?.value);
  return o?.k === 'session' ? { hash: o.h, masked: o.m } : null;
}

// Attach a plan to an account (by planner or couple token). The token itself proves access.
export async function claim(user, season, kind) {
  season.accounts = [...(season.accounts ?? []).filter((a) => !(a.hash === user.hash && a.kind === kind)), { hash: user.hash, kind }].slice(-6);
  await store.put(season);
  await store.flag(`acct-${user.hash}`, season.id);
}

export async function myPlans(user) {
  const out = [];
  for (const id of await store.flagged(`acct-${user.hash}`)) {
    const s = await store.get(String(id).replace(/\.json$/, '')).catch(() => null);
    if (!s) continue;
    for (const a of (s.accounts ?? []).filter((x) => x.hash === user.hash)) {
      out.push({ kind: a.kind, title: s.draft?.title ?? 'Your dates (still planning)', path: a.kind === 'planner' ? `/p/${s.plannerToken}` : `/s/${s.coupleToken}`, at: s.createdAt, theme: s.profile?.theme });
    }
  }
  return out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
}

// Signed in and opening a plan's private link (or creating one)? Keep it in My dates.
export async function autoClaim(season, kind) {
  const user = await currentUser().catch(() => null);
  if (!user || (season.accounts ?? []).some((a) => a.hash === user.hash && a.kind === kind)) return;
  await claim(user, season, kind);
}
