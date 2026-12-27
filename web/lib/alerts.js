// Emails the developer when something is broken for visitors. One email per problem per hour, so a bad night is a
// handful of emails, not thousands. Private links never go in: a token in an address opens somebody's plan.
import { store } from './store.js';
import { notifyDeveloper } from './mail.js';

export const hideTokens = (t) => String(t ?? '').split('?')[0].replace(/\/(p|s|m)\/[^/\s]+/g, '/$1/…');
const slug = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60);
const sent = new Set(); // this server's own memory, for when the shared store is the thing that broke

export async function alertOnce(subject, text, { every = 'hour', now = new Date(), db = store, notify = notifyDeveloper } = {}) {
  const key = `alert-${slug(subject)}-${now.toISOString().slice(0, every === 'day' ? 10 : 13)}`;
  if (sent.has(key)) return false;
  sent.add(key);
  try {
    if ((await db.flagged(key)).length) return false;
    await db.flag(key, 'sent');
  } catch { /* the store is down: still worth an email */ }
  await Promise.race([notify(subject, text), new Promise((r) => { setTimeout(r, 4000).unref?.(); })]); // never hold a visitor up
  return true;
}

// Called by instrumentation.js for every error a page or route didn't handle.
export const alertServerError = (err, request, context, opts) => {
  const where = context?.routePath ?? hideTokens(request?.path);
  return alertOnce(`Error on ${where}`, [
    `${err?.name ?? 'Error'} on ${request?.method ?? 'GET'} ${where}. More of the same this hour won't be emailed.`,
    `Details are in the Vercel logs${err?.digest ? `, digest ${err.digest}` : ''}.`,
  ].join('\n'), opts);
};
