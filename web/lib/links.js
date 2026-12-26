// "Email me my link": the private link is still the only key. We never store the email address itself,
// only a keyed hash of it, so we can answer "which plans belong to this address?" when someone asks,
// and send the links to the address they just typed.
import { createHmac } from 'node:crypto';
import { store } from './store.js';
import { SITE_URL } from './site.js';
import { sendMail, mailConfigured } from './mail.js';

export const EMAIL_RE = /^[^\s@<>()",;:]{1,64}@[^\s@<>()",;:]{1,190}\.[a-z]{2,}$/i;
const norm = (e) => String(e ?? '').trim().toLowerCase();
export const emailHash = (e) => createHmac('sha256', process.env.EMAIL_PEPPER || 'mallow-local').update(norm(e)).digest('hex').slice(0, 40);

// Light per-instance limits: 3 sends an hour per address, 10 per visitor.
const hits = new Map();
export function allowed(...keys) {
  const now = Date.now();
  for (const [k, max] of keys) { const h = (hits.get(k) ?? []).filter((t) => now - t < 36e5); if (h.length >= max) return false; }
  for (const [k] of keys) hits.set(k, [...(hits.get(k) ?? []).filter((t) => now - t < 36e5), now]);
  return true;
}

const LABEL = { planner: 'Your planner page', couple: 'Your secret plans' };
const pathFor = (kind, s) => (kind === 'planner' ? `/p/${s.plannerToken}` : `/s/${s.coupleToken}`);

function render(origin, items) {
  const lines = items.map((x) => `${x.title}\n${LABEL[x.kind]}: ${origin}${x.path}`);
  const text = `Here ${items.length === 1 ? 'is your Mallow link' : 'are your Mallow links'}. Anyone with a link can open it, so keep ${items.length === 1 ? 'it' : 'them'} to yourself.\n\n${lines.join('\n\n')}\n\nDidn't ask for this? You can ignore it.`;
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const html = `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto;color:#2B1A22">
<img src="${SITE_URL}/logo-email.png?v=4" alt="Mallow" width="180" style="display:block;margin:0 0 8px">
<p>Here ${items.length === 1 ? 'is your link' : 'are your links'}. Anyone with a link can open it, so keep ${items.length === 1 ? 'it' : 'them'} to yourself.</p>
${items.map((x) => `<p style="margin:20px 0"><strong>${esc(x.title)}</strong><br><a href="${esc(origin + x.path)}" style="display:inline-block;margin-top:8px;background:#D9466F;color:#fff;padding:10px 16px;border-radius:999px;text-decoration:none">Open ${esc(LABEL[x.kind].toLowerCase())}</a></p>`).join('')}
<p style="color:#7a6a70;font-size:13px">Didn't ask for this? You can ignore it.</p></div>`;
  return { text, html };
}

// Save this address (plus a 4-digit code they choose) against a plan. Pilot: nothing is emailed unless
// email is switched on; they come back by typing the address and code on the home page.
// The code matters: a partner who knows the planner's email must not be able to open the planner page.
export const CODE_RE = /^\d{4}$/;
const codeHash = (email, code) => createHmac('sha256', process.env.EMAIL_PEPPER || 'mallow-local').update(`${norm(email)}#${code}`).digest('hex').slice(0, 40);

export async function emailLink(season, kind, email, code, origin) {
  if (!EMAIL_RE.test(norm(email))) return { ok: false, error: 'That email doesn’t look right.' };
  if (!CODE_RE.test(String(code ?? ''))) return { ok: false, error: 'Pick a 4-digit code.' };
  const hash = emailHash(email);
  if (!allowed([`s:${season.id}:${kind}`, 10])) return { ok: false, error: 'Saved already. Try again later to change it.' };
  season.emailLinks = [...(season.emailLinks ?? []).filter((e) => !(e.hash === hash && e.kind === kind)), { hash, kind, code: codeHash(email, code) }].slice(-6);
  await store.put(season);
  await store.flag(`email-${hash}`, season.id);
  if (mailConfigured()) {
    const { text, html } = render(origin, [{ kind, title: season.draft?.title ?? 'Your Mallow plans', path: pathFor(kind, season) }]);
    try { await sendMail({ to: norm(email), subject: 'Your Mallow link', text, html }); } catch { /* saved anyway */ }
  }
  return { ok: true, message: 'Saved. On any phone or computer, open the Mallow home page and use “Find my dates” with this email and code.' };
}

// "Find my dates": the links saved under this address and code. Wrong code or no plans get the same answer.
export async function recoverLinks(email, code, visitor = 'x') {
  const none = { ok: false, error: 'Nothing found for that email and code.' };
  if (!EMAIL_RE.test(norm(email)) || !CODE_RE.test(String(code ?? ''))) return { ok: false, error: 'Type your email and your 4-digit code.' };
  const hash = emailHash(email);
  // Slow down guessing: 5 tries an hour per address, 15 per visitor.
  if (!allowed([`try:${hash}`, 5], [`v:${visitor}`, 15])) return { ok: false, error: 'Too many tries. Wait an hour and try again.' };
  const want = codeHash(email, code);
  const items = [];
  for (const id of await store.flagged(`email-${hash}`)) {
    const s = await store.get(String(id).replace(/\.json$/, ''));
    if (!s) continue;
    for (const e of (s.emailLinks ?? []).filter((x) => x.hash === hash && x.code === want)) items.push({ kind: e.kind, title: s.draft?.title ?? 'Your Mallow plans', path: pathFor(e.kind, s) });
  }
  return items.length ? { ok: true, items } : none;
}
