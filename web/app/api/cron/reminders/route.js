// Runs every 15 minutes (web/vercel.json). Vercel sends "Authorization: Bearer $CRON_SECRET".
// Only seasons with at least one subscribed device are read.
import * as webpushModule from 'web-push';
const webpush = webpushModule.default ?? webpushModule;
import { store } from '../../../../lib/store.js';
import { reminderDates } from '../../../../lib/seasons.js';
import { deliver, deliverTo, plannerReminders } from '../../../../lib/reminders.js';
import { refreshWeather, weatherNotes } from '../../../../lib/weather.js';
import { json } from '../../../../lib/http.js';
import { deliverMeetReminders } from '../../../../lib/meet.js';
import { sendMail, mailConfigured } from '../../../../lib/mail.js';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return json({ error: 'Unauthorized' }, 401);
  const origin = (process.env.SITE_URL || new URL(req.url).origin).replace(/\/$/, '');
  // "Pick a spot for us": the one how-did-it-go email, for people who asked for it.
  const meets = mailConfigured() ? await deliverMeetReminders({ send: sendMail, origin }).catch((e) => ({ error: e.message })) : { off: true };
  const { VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: priv, VAPID_SUBJECT: subject = 'mailto:reminders@example.invalid' } = process.env;
  if (!pub || !priv) return json({ error: 'Push keys are not set.', meets }, 503);
  webpush.setVapidDetails(subject, pub, priv);
  const send = (sub, payload) => webpush.sendNotification(sub, payload, { TTL: 6 * 3600, urgency: 'normal' });

  const now = new Date();
  const report = { seasons: 0, sent: 0, dropped: 0, errors: 0 };
  for (const id of await store.flagged('push')) {
    try {
      const s = await store.get(id);
      if (!(s?.push?.subs?.length || s?.push?.plannerSubs?.length) || s.status !== 'live') continue;
      report.seasons++;
      await refreshWeather(s, { now }); // cached for 3 hours; keeps the eve note and weather warnings current
      const r = await deliver(s, reminderDates(s, now), { send, now, url: `${origin}/s/${s.coupleToken}` });
      const pr = await deliverTo(s, 'plannerSubs', plannerReminders(s, weatherNotes(s, now), now), { send, now, url: `${origin}/p/${s.plannerToken}` });
      // Saved onto a fresh copy: on a date they may have tapped to the next stop while these were going out.
      if (r.due || pr.due) { const cur = await store.get(id); if (cur) await store.put({ ...cur, push: s.push }); }
      report.sent += r.sent + pr.sent; report.dropped += r.dropped + pr.dropped;
    } catch (e) { report.errors++; console.error('reminders', id, e?.message); }
  }
  return json({ ...report, meets });
}
