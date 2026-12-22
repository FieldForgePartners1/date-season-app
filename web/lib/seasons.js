// Season lifecycle: signup -> generate (shortlist + AI draft + validation) -> planner approves ->
// couple plays. Everything secret (answers, venues, booking tasks) stays server-side; the couple's
// browser only ever receives what they have earned.
import { randomBytes, randomUUID } from 'node:crypto';
import {
  geocode, profileFromSignup, shortlistFor, draftSeason,
  validateSeason, seasonIcs, THEMES, spendSoFar,
} from '@date-season/engine';
import { SYSTEM, userMessage } from '@date-season/engine/prompt';
import { completion } from './ai.js';
import { store } from './store.js';
import { isOpen, opensAt } from './release.js';
import { addSubscription, removeSubscription } from './reminders.js';
import { lockedReason, swapOptions, plain } from './edits.js';

const token = () => randomBytes(18).toString('base64url');
const norm = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z]/g, '');
export const UNLOCK_POINTS = 10;
export const HINT_COST = 2;
const MAX_GUESSES_PER_HOUR = 30;

export async function createSeason(input) {
  const place = input.area ? await geocode(input.area) : null;
  const profile = profileFromSignup(input, place);
  const season = {
    id: profile.id,
    plannerToken: token(),
    coupleToken: token(),
    createdAt: new Date().toISOString(),
    status: 'new',
    names: { planner: clip(input.plannerName), partner: clip(input.partnerName) },
    profile,
    log: [],
    progress: { opened: false, unlocked: {}, hints: {}, challenges: {}, guesses: [] },
  };
  await store.put(season);
  return season;
}
const clip = (s) => (s ? String(s).trim().slice(0, 40) : '');

const note = (season, msg) => { season.log.push({ at: new Date().toISOString(), msg }); };

// Long-running: call from a background task. Saves progress as it goes so the planner page can poll.
export async function generate(id, { complete = completion() } = {}) {
  const season = await store.get(id);
  if (!season) throw new Error('No such season');
  try {
    season.status = 'shortlisting'; note(season, 'Finding open, well-rated places and real events near you'); await store.put(season);
    season.shortlist = await shortlistFor(season.profile, (m) => note(season, m.trim()));
    const usable = season.shortlist.dates.filter((d) => d.template).length;
    if (!usable) throw new Error('No date could be filled with open, nearby, well-rated places. Try wider travel or different times.');
    if (!complete) {
      // No AI key configured (development): store the request so a draft can be supplied by hand.
      season.status = 'awaiting-draft';
      season.request = { system: SYSTEM, user: userMessage(season.profile, season.shortlist) };
      note(season, 'No AI key set: waiting for a draft to be pasted in (development mode)');
      return await store.put(season);
    }
    season.status = 'drafting'; note(season, 'Writing the clues'); await store.put(season);
    const { draft, results } = await draftSeason(season.profile, season.shortlist, complete, { log: (m) => note(season, m.trim()) });
    return await finish(season, draft, results);
  } catch (e) {
    season.status = 'failed'; season.error = e.message; note(season, `Failed: ${e.message}`);
    return await store.put(season);
  } finally {
    const s = spendSoFar();
    note(season, `Data spend so far this server run: DataForSEO $${s.dataforseoUsd}, Firecrawl ${s.firecrawlCredits} credits`);
    await store.put(season).catch(() => {});
  }
}

async function finish(season, draft, results) {
  season.draft = draft;
  season.results = results;
  const ok = results.filter((r) => r.ok).length;
  season.status = ok === 0 ? 'failed' : 'ready';
  if (ok === 0) season.error = 'No date passed the checks.';
  note(season, `${ok} of ${results.length} dates passed every check`);
  return store.put(season);
}

export async function acceptDraft(season, raw) {
  const s = raw.indexOf('{');
  const e = raw.lastIndexOf('}');
  const draft = { shortlistVersion: season.shortlist.version, ...JSON.parse(raw.slice(s, e + 1)) };
  return finish(season, draft, validateSeason(season.profile, season.shortlist, draft));
}

export async function approve(season) {
  if (season.status !== 'ready') throw new Error('Only a ready season can be approved.');
  season.status = 'live';
  season.approvedAt = new Date().toISOString();
  note(season, 'Approved and shared');
  return store.put(season);
}

// Dates the couple will see: validated ones only, in order.
const liveDates = (season) => {
  const ok = new Set((season.results ?? []).filter((r) => r.ok).map((r) => r.date));
  return (season.draft?.dates ?? []).filter((d) => ok.has(d.date)).sort((a, b) => a.date.localeCompare(b.date));
};
const resultFor = (season, date) => season.results.find((r) => r.date === date);
const windowFor = (season, date) => season.shortlist.dates.find((d) => d.date === date);

export function points(season) {
  const p = season.progress;
  let total = 0;
  for (const d of liveDates(season)) {
    if (p.unlocked[d.date]) total += UNLOCK_POINTS;
    if (p.hints[d.date]) total -= HINT_COST;
    (d.challenges ?? []).forEach((c, i) => { if (p.challenges[`${d.date}:${i}`]) total += c.points; });
  }
  return Math.max(0, total);
}

// What the couple's browser receives. preview=true lets the planner see it as if every clue were open.
export function coupleView(season, { now = new Date(), preview = false } = {}) {
  const p = season.progress;
  const theme = THEMES[season.profile.theme];
  const base = {
    title: season.draft?.title ?? 'Your season',
    themeId: season.profile.theme,
    theme: { name: theme.name, palette: theme.palette, mascot: theme.mascot, confetti: theme.confetti, wrongAnswer: theme.wrongAnswer },
    mode: season.profile.mode,
    names: season.names,
    live: season.status === 'live' || preview,
    opened: p.opened || preview,
    opener: { teaser: season.draft?.opener?.teaser ?? '' },
    points: points(season),
  };
  if (!base.live) return { ...base, dates: [] };
  const dates = liveDates(season).map((d) => {
    const win = windowFor(season, d.date);
    const open = preview || isOpen(d.date, season.profile.timezone, now);
    const unlocked = !!p.unlocked[d.date];
    const view = {
      date: d.date, start: win.start, end: win.end,
      opensAt: opensAt(d.date, season.profile.timezone).toISOString(),
      teaser: d.teaser, open, unlocked, hintUsed: !!p.hints[d.date],
    };
    if (open) { view.clue = d.clue; view.answerLength = norm(d.keyword).length; }
    if (open && p.hints[d.date]) view.hint = d.hint;
    if (unlocked) {
      const r = resultFor(season, d.date);
      view.stops = r.stops.map((s) => ({
        slot: s.slot, name: s.name, address: s.address, arrive: s.arrive, leave: s.leave,
        whatToDo: s.whatToDo, optionalSpend: !!s.optionalSpend, mapsUrl: s.mapsUrl ?? null,
      }));
      view.challenges = (d.challenges ?? []).map((c, i) => ({ text: c.text, points: c.points, done: !!p.challenges[`${d.date}:${i}`] }));
    }
    return view;
  });
  const allDone = dates.length > 0 && dates.every((d) => d.unlocked);
  return { ...base, dates, finale: allDone ? season.draft.finale : null };
}

// The planner's view. Mode B: the buyer is surprised too, so no venues or answers here.
export function plannerView(season) {
  const surprised = season.profile.mode === 'B';
  return {
    id: season.id,
    status: season.status,
    error: season.error ?? null,
    log: season.log.slice(-12),
    profile: season.profile,
    names: season.names,
    coupleToken: season.status === 'live' ? season.coupleToken : null,
    request: season.status === 'awaiting-draft' ? season.request : null,
    title: season.draft?.title ?? null,
    surprised,
    dates: (season.results ?? []).map((r) => {
      const d = season.draft.dates.find((x) => x.date === r.date) ?? {};
      const win = windowFor(season, r.date) ?? {};
      return {
        date: r.date, start: win.start, end: win.end, ok: r.ok, errors: r.errors.map(plain), warnings: r.warnings,
        template: win.templateName ?? d.template,
        farTrip: !!win.farTrip, needsApproval: !!win.needsApproval,
        locked: lockedReason(season, r.date),
        solved: !!season.progress?.unlocked?.[r.date],
        ...(surprised ? {} : {
          teaser: d.teaser, clue: d.clue, hint: d.hint, keyword: d.keyword, teaserMayBeStale: !!d.teaserMayBeStale,
          stops: (d.stops ?? []).map((st, i) => {
            const slot = win.slots?.[i];
            const v = slot?.candidates.find((c) => c.key === st.venueId || c.venueId === st.venueId) ?? {};
            return {
              name: v.name, address: v.address, arrive: st.arrive, leave: st.leave, whatToDo: st.whatToDo, mapsUrl: v.mapsUrl ?? null,
              role: slot?.role ?? null,
              alternatives: lockedReason(season, r.date) ? [] : swapOptions(season, r.date, i),
            };
          }),
          bookingTasks: d.bookingTasks ?? [],
        }),
      };
    }),
    removed: (season.removed ?? []).map((date) => { const w = windowFor(season, date) ?? {}; return { date, start: w.start, end: w.end, template: w.templateName }; }),
    canRewrite: !!completion(),
    opener: surprised ? null : season.draft?.opener ?? null,
  };
}

// Guesses are rate-limited per season so the keyword can't be brute-forced.
function allowGuess(season, now = Date.now()) {
  season.progress.guesses = season.progress.guesses.filter((t) => now - t < 36e5);
  if (season.progress.guesses.length >= MAX_GUESSES_PER_HOUR) return false;
  season.progress.guesses.push(now);
  return true;
}

export async function tryUnlock(season, which, guess, now = new Date()) {
  if (season.status !== 'live') return { ok: false, reason: 'not-live' };
  if (!allowGuess(season, now.getTime())) { await store.put(season); return { ok: false, reason: 'slow-down' }; }
  let right;
  if (which === 'opener') {
    right = norm(guess) === norm(season.draft.opener?.keyword);
    if (right) season.progress.opened = true;
  } else {
    const d = liveDates(season).find((x) => x.date === which);
    if (!d) return { ok: false, reason: 'no-such-date' };
    if (!isOpen(d.date, season.profile.timezone, now)) return { ok: false, reason: 'not-open' };
    right = norm(guess) === norm(d.keyword);
    if (right) season.progress.unlocked[d.date] = new Date().toISOString();
  }
  await store.put(season);
  return { ok: right, reason: right ? null : 'wrong' };
}

export async function useHint(season, date, now = new Date()) {
  const d = liveDates(season).find((x) => x.date === date);
  if (!d || season.status !== 'live' || !isOpen(d.date, season.profile.timezone, now)) return false;
  season.progress.hints[date] = true;
  await store.put(season);
  return true;
}

export async function toggleChallenge(season, date, index) {
  const d = liveDates(season).find((x) => x.date === date);
  if (!d || !season.progress.unlocked[date] || !d.challenges?.[index]) return false;
  const k = `${date}:${index}`;
  season.progress.challenges[k] = !season.progress.challenges[k];
  await store.put(season);
  return true;
}

export function calendarFor(season, version) {
  if (version === 'planner' && season.profile.mode === 'B') version = 'couple';
  return seasonIcs(season.profile, season.shortlist, season.draft, season.results, version);
}

// Dates as the reminder job needs them: couple-visible dates with their time window.
export const reminderDates = (season) => liveDates(season).map((d) => {
  const w = windowFor(season, d.date);
  return { date: d.date, start: w.start, end: w.end };
});

export async function subscribe(season, sub) {
  if (season.status !== 'live' || !addSubscription(season, sub)) return false;
  await store.put(season);
  await store.flag('push', season.id);
  return true;
}

export async function unsubscribe(season, endpoint) {
  removeSubscription(season, String(endpoint ?? ''));
  await store.put(season);
}

export const byPlannerToken = (t) => store.byToken('plannerToken', t);
export const byCoupleToken = (t) => store.byToken('coupleToken', t);
export const newId = () => randomUUID();
