// Planning costs real money (an AI model and venue searches) and needs no account, so it has a ceiling: a few runs an
// hour per visitor, and a daily total for the whole site. Same idea as the daily searches cap in lib/meet.js.
import { store } from './store.js';
import { allowed } from './links.js';
import { alertOnce } from './alerts.js';

export const DAILY_PLANS = Number(process.env.DAILY_PLANS) || 100;
export const HOURLY_PER_VISITOR = 12;

// Returns null when planning may start, or what to tell the person.
export async function planRefused(id, visitor, { now = new Date(), db = store, max = DAILY_PLANS } = {}) {
  if (!allowed([`plan:${visitor}`, HOURLY_PER_VISITOR])) return 'That’s a lot of plans in one hour. Your answers are saved. Try again in an hour.';
  const name = `plan-run-${now.toISOString().slice(0, 10)}`;
  const used = await db.flagged(name).catch(() => []); // if the count can't be read, planning goes ahead
  if (used.length >= max * 0.8) await alertOnce(used.length >= max ? 'The daily plan limit is used up' : 'Most of the daily plan limit is used', [
    `${used.length} of ${max} plans have started today (UTC).${used.length >= max ? ' New visitors are being told to come back tomorrow.' : ''}`,
    'If that is a script and not people: Vercel, Firewall, turn on Attack Mode. If it is people: raise DAILY_PLANS in Vercel.',
  ].join('\n'), { every: 'day', now, db });
  if (used.length >= max) return 'Mallow has planned all it can for today. Your answers are saved. Try again tomorrow.';
  await db.flag(name, `${id}-${now.getTime()}`).catch(() => {});
  return null;
}

// Asking Mallow and rewriting clues call the AI model too. Nobody edits one plan this often by hand.
export const HOURLY_AI_PER_PLAN = 40;
export const aiRefused = (id) => (allowed([`ai:${id}`, HOURLY_AI_PER_PLAN]) ? null : 'That’s a lot of changes in one hour. Your plan is saved. Try again in an hour.');
