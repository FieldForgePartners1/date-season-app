// Runs every 15 minutes (web/vercel.json). Vercel sends "Authorization: Bearer $CRON_SECRET".
// Only seasons with at least one subscribed device are read.
import * as webpushModule from 'web-push';
const webpush = webpushModule.default ?? webpushModule;
import { store } from '../../../../lib/store.js';
import { reminderDates } from '../../../../lib/seasons.js';
import { deliver } from '../../../../lib/reminders.js';
import { json } from '../../../../lib/http.js';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return json({ error: 'Unauthorized' }, 401);
  const { VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: priv, VAPID_SUBJECT: subject = 'mailto:reminders@example.invalid' } = process.env;
  if (!pub || !priv) return json({ error: 'Push keys are not set.' }, 503);
  webpush.setVapidDetails(subject, pub, priv);
  const send = (sub, payload) => webpush.sendNotification(sub, payload, { TTL: 6 * 3600, urgency: 'normal' });

  const origin = new URL(req.url).origin;
  const now = new Date();
  const report = { seasons: 0, sent: 0, dropped: 0, errors: 0 };
  for (const id of await store.flagged('push')) {
    try {
      const s = await store.get(id);
      if (!s?.push?.subs?.length || s.status !== 'live') continue;
      report.seasons++;
      const r = await deliver(s, reminderDates(s), { send, now, url: `${origin}/s/${s.coupleToken}` });
      if (r.due) await store.put(s);
      report.sent += r.sent; report.dropped += r.dropped;
    } catch (e) { report.errors++; console.error('reminders', id, e?.message); }
  }
  return json(report);
}
