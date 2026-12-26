// Push reminders for the couple. Two nudges per date:
//   eve:  6pm local the evening before ("keep tomorrow free")
//   open: when the riddle opens (see lib/schedule.js)
// The text never names a place, a clue or an answer: a lock screen is not a secret.
// Subscriptions live on the season (season.push.subs); sent reminders are recorded in season.push.sent,
// so a reminder goes out once even if the cron job runs late or twice.
import { scheduleFor } from './schedule.js';
import { planTasks } from './tasks.js';
import { offsetFor } from '@date-season/engine/tz';
import { words } from './labels.js';

export const EVE_HOUR = 18;
export const GRACE_MS = 6 * 36e5; // a reminder more than 6h late is skipped, not sent at a silly hour
export const MAX_SUBS = 10;

const weekday = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
const t12 = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`; };
const dayBefore = (iso) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); };

export function eveAt(isoDate, timezone) {
  const prev = dayBefore(isoDate);
  const offset = timezone ? offsetFor(timezone, prev) : 0;
  const [y, m, d] = prev.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, EVE_HOUR - offset, 0));
}

// Which reminders should go out now? Pure: reads the season, changes nothing.
// `dates` are the couple-visible dates: [{ date, start, end }].
export function dueReminders(season, dates, now = new Date()) {
  if (season.status !== 'live' || season.kept) return [];
  const sent = season.push?.sent ?? {};
  const tz = season.profile.timezone;
  const out = [];
  for (const d of dates) {
    const day = weekday(d.date);
    const t = scheduleFor(d.date, d.start, tz);
    const seq = season.profile.clueStyle === 'sequence';
    const riddleWhen = t.morning ? 'at 7pm tonight' : 'at 7am';
    const items = [
      { kind: 'eve', at: eveAt(d.date, tz), title: `Tomorrow: keep ${t12(d.start)} to ${t12(d.end)} free`, body: seq ? `${day}'s riddle arrives ${riddleWhen}. Cracked the code yet?` : `${day}'s clue arrives ${riddleWhen}. No peeking until then.` },
      { kind: 'open', at: t.riddle, title: `${day}'s ${seq ? 'riddle' : 'clue'} is open`, body: 'Solve it to find out where you are going.' },
    ];
    if (seq) items.push(
      { kind: 'cipher', at: t.code, title: 'A coded message just arrived', body: `Crack it before ${day} for 20 points. It only gets easier from here.` },
      { kind: 'easy', at: t.easy, title: `${day}'s easy clue is out`, body: 'Last chance. Still worth 5 points.' },
    );
    // Morning dates: the riddle goes out the evening before, so the eve note would land after it.
    if (t.morning) items[0].at = new Date(t.riddle.getTime() - 60 * 60e3);
    if (d.wear) items[0].body += ` ${d.wear}`;
    for (const it of items) {
      const key = `${d.date}:${it.kind}`;
      if (sent[key]) continue;
      if (now < it.at || now - it.at > GRACE_MS) continue;
      if (it.kind !== 'eve' && season.progress?.unlocked?.[d.date]) continue;
      out.push({ key, date: d.date, kind: it.kind, title: it.title, body: it.body });
    }
  }
  return out;
}

// Check a browser PushSubscription before storing it. Returns a clean copy or null.
export function cleanSubscription(sub) {
  try {
    const u = new URL(String(sub?.endpoint ?? ''));
    const { p256dh, auth } = sub.keys ?? {};
    const b64 = /^[A-Za-z0-9_-]{8,200}=*$/;
    if (u.protocol !== 'https:' || !b64.test(p256dh ?? '') || !b64.test(auth ?? '')) return null;
    return { endpoint: u.toString(), keys: { p256dh, auth } };
  } catch { return null; }
}

// list: 'subs' (the couple's devices) or 'plannerSubs' (the planner's devices).
export function addSubscription(season, sub, list = 'subs') {
  const clean = cleanSubscription(sub);
  if (!clean) return false;
  season.push ??= { subs: [], sent: {} };
  season.push.sent ??= {};
  season.push[list] = [...(season.push[list] ?? []).filter((s) => s.endpoint !== clean.endpoint), { ...clean, addedAt: new Date().toISOString() }].slice(-MAX_SUBS);
  return true;
}

export function removeSubscription(season, endpoint, list = 'subs') {
  if (!season.push?.[list]) return;
  season.push[list] = season.push[list].filter((s) => s.endpoint !== endpoint);
}

// Send the due reminders to every subscribed device. `send(sub, payload)` is web-push's sendNotification
// (injected so tests never touch the network). Gone subscriptions (404/410) are dropped.
export async function deliver(season, dates, { send, now = new Date(), url }) {
  return deliverTo(season, 'subs', dueReminders(season, dates, now), { send, now, url });
}

export async function deliverTo(season, list, due, { send, now = new Date(), url }) {
  if (!due.length || !season.push?.[list]?.length) return { sent: 0, due: due.length, dropped: 0 };
  let sent = 0; const gone = new Set();
  for (const r of due) {
    const payload = JSON.stringify({ title: r.title, body: r.body, url, tag: r.key });
    for (const sub of season.push[list]) {
      if (gone.has(sub.endpoint)) continue;
      try { await send(sub, payload); sent++; } catch (e) {
        if (e?.statusCode === 404 || e?.statusCode === 410) gone.add(sub.endpoint);
      }
    }
    season.push.sent[r.key] = now.toISOString();
  }
  season.push[list] = season.push[list].filter((s) => !gone.has(s.endpoint));
  return { sent, due: due.length, dropped: gone.size };
}

// The planner's reminders. Never on the couple's devices.
//   book:    10am local, 5 days before, if the date has things to book (planner-plans mode only)
//   weather: as soon as the 7-day re-check finds a problem with an outdoor stop (8am-9pm local only),
//            while the date can still change. Once per date and kind of problem.
// `notes` is weatherNotes(season, now) from weather.js.
export const PLANNER_HOURS = [8, 21];
export function plannerReminders(season, notes, now = new Date()) {
  if (season.status !== 'live') return [];
  const sent = season.push?.sent ?? {};
  const tz = season.profile.timezone;
  const out = [];
  const localHour = (iso) => (now.getUTCHours() + (tz ? offsetFor(tz, iso) : 0) + 24) % 24;
  for (const d of season.draft?.dates ?? []) {
    if ((season.removed ?? []).some((r) => r.date === d.date)) continue;
    const day = weekday(d.date);
    const tasks = planTasks({ bookingTasks: d.bookingTasks }).reserve.length;
    if (season.profile.mode !== 'B' && tasks) {
      const at = eveAt(d.date, tz); at.setUTCDate(at.getUTCDate() - 4); at.setUTCHours(at.getUTCHours() - 8); // 10am, 5 days before
      const key = `${d.date}:p-book`;
      if (!sent[key] && now >= at && now - at <= GRACE_MS) out.push({ key, date: d.date, kind: 'book', title: `${day}'s ${words(season.profile).one}: ${tasks} thing${tasks > 1 ? 's' : ''} to reserve`, body: `Open your planner page to see what to reserve. ${season.profile.party?.kind === 'group' ? (season.profile.family ? 'The family sees' : 'The group sees') : `${season.names?.partner || (season.profile.vibe === 'friends' ? 'Your friend' : 'Your partner')} sees`} nothing.` });
    }
    const w = notes[d.date];
    if (w?.issue && !w.dismissed && !w.locked) {
      const key = `${d.date}:p-weather:${w.issue.kind}`;
      const h = localHour(d.date);
      if (!sent[key] && h >= PLANNER_HOURS[0] && h < PLANNER_HOURS[1]) out.push({ key, date: d.date, kind: 'weather', title: `Weather check for ${day}`, body: `${w.issue.text}, and part of the date is outdoors. Tap to swap it or re-plan.` });
    }
  }
  return out;
}
