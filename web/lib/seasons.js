// Season lifecycle: signup -> generate (shortlist + AI draft + validation) -> planner approves ->
// couple plays. Everything secret (answers, venues, booking tasks) stays server-side; the couple's
// browser only ever receives what they have earned.
import { randomBytes, randomUUID } from 'node:crypto';
import { puzzleFor, PUZZLE_STYLES } from './puzzles.js';
const PUZZLE_KEYS = Object.keys(PUZZLE_STYLES);
import {
  geocode, profileFromSignup, shortlistFor, draftSeason,
  validateSeason, seasonIcs, THEMES, spendSoFar,
} from '@date-season/engine';
import { SYSTEM, userMessage } from '@date-season/engine/prompt';
import { completion } from './ai.js';
import { store } from './store.js';
import { vault } from './backup.js';
import { alertOnce } from './alerts.js';
import { weatherNotes, wearFor } from './weather.js';
import { airFor } from '@date-season/engine/climate';
import { dressNote } from './dress.js';
import { scheduleFor, localAt } from './schedule.js';
import { offsetFor } from '@date-season/engine/tz';
import { addSubscription, removeSubscription } from './reminders.js';
import { seasonEvents, googleUrl } from '@date-season/engine/ics';
import { lockedReason, swapOptions, plain, problems, overrideKind, isFixing, revalidate } from './edits.js';
import { shownResults, datesToFix, claimFix, autoFix } from './fix.js';
import { sunsetLocalMinutes } from '@date-season/engine/sun';
import { profileOffset } from '@date-season/engine/tz';
import { shiftDays } from './schedule.js';
import { cipherFor, themeCipher, stageTimes, stageNow, STAGE_POINTS } from './cipher.js';
import { guessOffsFor, guessView, winners, doneGuessing, GUESS_POINTS } from './guessoff.js';
import { localFacts, themeFacts, namesPlace, readArticle } from './localFacts.js';
import { addTheme, dropFor, themeAsk, themedSeen, themesToTry } from './themed.js';
import { ARTICLES } from './themeData.js';
import { stepsView, stepAction, stopNudges, newSteps, challengeStops, namesLater } from './steps.js';
import { favorView, favorAction } from './favors.js';
import { words } from './labels.js';
import { circleOf } from './again.js';
import { hasMinors, onePhone, FAMILY_MIN, FAMILY_MAX } from '@date-season/engine/family';
import { PLAN_IDS, usageFor } from './plans.js';

const token = () => randomBytes(18).toString('base64url');
const norm = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z]/g, '');
export const UNLOCK_POINTS = 10;
export const HINT_COST = 2;
const MAX_GUESSES_PER_HOUR = 30;
// Groups are 4 to 6 people, the planner included. Bigger groups are future work.
export const MIN_GUESTS = 3, MAX_GUESTS = 5;
const isGroup = (season) => season.profile?.party?.kind === 'group';
// "Keep it to myself": the planner uses the plan as their own idea. There is no partner link, clue or
// reminder, and nothing the partner might see names Mallow. Only for a planner planning for one person:
// a group, a surprise for both, and a gift all need a link. Once a partner has opened it, it can't be un-shared.
const canKeep = (season) => season.profile?.mode === 'A' && !isGroup(season) && !season.gift
  && !season.progress?.opened && !Object.keys(season.progress?.unlocked ?? {}).length && !season.push?.subs?.length;

// learned: what the same people's earlier plan taught us (see learn.js), or null for a fresh start.
export async function createSeason(input, { learned = null } = {}) {
  const place = input.area ? await geocode(input.area) : null;
  // Family: 1 to 5 names besides the planner. One name is a pair; two or more get a link each, like a group.
  // With anyone under 13, only a head count: any names sent are dropped here, never stored.
  const young = onePhone({ family: input.family });
  if (young) {
    const size = Number(input.familySize);
    if (!(Number.isInteger(size) && size >= FAMILY_MIN && size <= FAMILY_MAX)) throw Object.assign(new Error('family'), { problems: [`Tell us how many of you are coming, ${FAMILY_MIN} to ${FAMILY_MAX}.`] });
    input = { ...input, group: false, guests: [], partnerName: '' };
  }
  const kin = input.family && !young ? [...new Set((Array.isArray(input.guests) ? input.guests : []).map(clip).filter(Boolean))].slice(0, FAMILY_MAX - 1) : null;
  if (kin && !kin.length) throw Object.assign(new Error('family'), { problems: ['Add the name of at least one person coming with you.'] });
  if (kin) input = { ...input, group: kin.length > 1, guests: kin, familySize: kin.length + 1, partnerName: kin.length > 1 ? '' : kin[0] };
  const profile = profileFromSignup(input, place);
  // A group: everyone but the planner gets their own link (the group link plus a personal key).
  const guests = input.group ? [...new Set((Array.isArray(input.guests) ? input.guests : []).map(clip).filter(Boolean))].slice(0, MAX_GUESTS)
    .map((name) => ({ key: randomBytes(5).toString('base64url').replace(/[-_]/g, 'x'), name })) : [];
  if (input.group && !kin && guests.length < MIN_GUESTS) throw Object.assign(new Error('group'), { problems: [`A group is 4 to 6 people: add ${MIN_GUESTS} to ${MAX_GUESTS} names besides yours.`] });
  if (guests.length) profile.vibe = 'friends'; // groups are platonic adventures
  const before = learned?.from ? await store.get(learned.from).catch(() => null) : null;
  const season = {
    id: profile.id,
    plannerToken: token(),
    coupleToken: token(),
    createdAt: new Date().toISOString(),
    status: 'new',
    codes: 2, // which set of coded messages: see lib/cipher.js
    themed: 1, themedHad: themedSeen(before), // each theme's own game, question, fact and code: see lib/themed.js
    names: { planner: clip(input.plannerName), partner: clip(input.partnerName) },
    ...(guests.length ? { guests } : {}),
    ...(input.keep === true && profile.mode === 'A' && !guests.length ? { kept: true } : {}), // see canKeep
    profile: { ...profile, ...(guests.length ? { party: { kind: 'group', size: guests.length + 1 } } : {}), clueStyle: input.clueStyle === 'single' ? 'single' : 'sequence', puzzleStyle: PUZZLE_KEYS.includes(input.puzzleStyle) ? input.puzzleStyle : 'riddle', ...([1, 4].includes(Number(input.planCount)) ? { keepDates: Number(input.planCount) } : {}),
      ...(learned ? { moreOf: learned.moreOf, lessOf: learned.lessOf, did: learned.did, been: learned.been, hadAnswers: learned.answers ?? [], lastKinds: learned.lastKinds ?? [] } : {}) },
    ...(learned ? { learned } : {}),
    log: [],
    progress: { opened: false, unlocked: {}, hints: {}, challenges: {}, guesses: [] },
  };
  await store.put(season);
  await store.flag('signups', season.id); // lets the team page count answers like "whose idea was this?"
  return season;
}
const clip = (s) => (s ? String(s).trim().slice(0, 40) : '');

const note = (season, msg) => { season.log.push({ at: new Date().toISOString(), msg }); };

// Long-running: call from a background task. Saves progress as it goes so the planner page can poll.
export async function generate(id, { complete = completion(), read = process.env.FIRECRAWL_API_KEY ? readArticle : null } = {}) {
  const season = await store.get(id);
  if (!season) throw new Error('No such season');
  const startedAt = Date.now();
  // One slip by the clue writer (a timeout, a busy server) shouldn't cost them the whole plan.
  const writer = complete && (async (...a) => {
    try { return await complete(...a); } catch (e) { note(season, `The clue writer didn’t answer (${e.message}). Trying once more`); return complete(...a); }
  });
  try {
    for (const k of ['fixing', 'fixes', 'overrides', 'removed']) delete season[k]; // they were about the plan being replaced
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
    // Written alongside the clues.
    const facts = read ? makeFacts(season, { complete, read }) : null;
    const themed = read ? makeThemeFacts(season, { complete, read }) : null;
    const { draft, results } = await draftSeason(season.profile, season.shortlist, writer, { log: (m) => note(season, m.trim()) });
    // Never hold the plan up for trivia: past 20 more seconds, go without.
    const soon = (job, none) => (job ? Promise.race([job, new Promise((r) => { setTimeout(r, 20e3, none).unref?.(); })]) : none);
    [season.facts, season.themeFacts] = await Promise.all([soon(facts, []), soon(themed, null)]);
    await finish(season, draft, results);
  } catch (e) {
    season.status = 'failed'; season.error = e.message; note(season, `Failed: ${e.message}`);
    // Nothing nearby fits is the visitor's to change. Anything else is ours to know about.
    if (!/^No date could be filled/.test(e.message)) await alertOnce('A plan failed', `${String(e.message).slice(0, 200)}\nThe planner sees this and can try again. More of the same this hour won't be emailed.`);
    return await store.put(season);
  } finally {
    const s = spendSoFar();
    note(season, `Data spend so far this server run: DataForSEO $${s.dataforseoUsd}, Firecrawl ${s.firecrawlCredits} credits`);
    await store.put(season).catch(() => {});
  }
  // Fix what didn't pass right away if there's time left. If not, the planner page asks for it.
  if (Date.now() - startedAt < 150e3) {
    const claim = await claimFix(season);
    if (claim) { await autoFix(id, claim, { complete, startedAt }); return store.get(id); }
  }
  return season;
}

// Questions about their area and those days, skipping any they had in the earlier plan this one learns from.
async function makeFacts(season, { complete, read }) {
  const before = season.learned?.from ? await store.get(season.learned.from).catch(() => null) : null;
  season.factsHad = [...(before?.factsHad ?? []), ...(before?.facts ?? []).map((f) => f.q)].slice(-60);
  const dates = season.shortlist.dates.filter((d) => d.template);
  return localFacts({
    label: season.profile.home?.label ?? season.profile.label,
    dates: dates.map((d) => d.date),
    names: dates.flatMap((d) => (d.slots ?? []).flatMap((x) => (x.candidates ?? []).map((c) => c.name))).filter(Boolean),
    avoid: season.factsHad,
  }, { complete, read, log: (m) => note(season, m) });
}

// The same for the plan's theme, from a few of the articles picked for it: a different few for each plan.
function makeThemeFacts(season, { complete, read }) {
  const { theme } = season.profile;
  const all = ARTICLES[theme] ?? [];
  const from = parseInt(season.id.replace(/[^0-9a-f]/gi, '').slice(0, 6) || '0', 16) % (all.length || 1);
  const dates = season.shortlist.dates.filter((d) => d.template);
  return themeFacts({
    theme: THEMES[theme].name, titles: all.map((_, i) => all[(from + i) % all.length]).slice(0, 4), count: dates.length,
    names: dates.flatMap((d) => (d.slots ?? []).flatMap((x) => (x.candidates ?? []).map((c) => c.name))).filter(Boolean),
    avoid: season.themedHad ?? [],
  }, { complete, read, log: (m) => note(season, m) });
}

async function finish(season, draft, results) {
  season.draft = draft;
  season.results = results;
  addTheme(season);
  const ok = results.filter((r) => r.ok).length;
  // With something to repair, even a plan where nothing passed is worth showing: each date can be fixed or overridden.
  const none = ok === 0 && !draft?.dates?.length;
  season.status = none ? 'failed' : 'ready';
  const W = words(season.profile);
  if (none) season.error = `No ${W.one} passed the checks.`;
  note(season, `${ok} of ${results.length} ${W.many} ready`);
  return store.put(season);
}

export async function acceptDraft(season, raw) {
  const s = raw.indexOf('{');
  const e = raw.lastIndexOf('}');
  const draft = { shortlistVersion: season.shortlist.version, ...JSON.parse(raw.slice(s, e + 1)) };
  return finish(season, draft, validateSeason(season.profile, season.shortlist, draft));
}

// The server stops a planning job after 5 minutes (maxDuration in the generate route). A job still marked as
// running after that was cut off, so it may be started again. 'new' only lasts the moment between signup and start.
const STALLED_MS = { new: 6e4, shortlisting: 6 * 6e4, drafting: 6 * 6e4 };
const jobStart = (season) => season.jobAt ?? season.log.findLast((l) => /Finding open/.test(l.msg))?.at ?? season.createdAt;
export const isStalled = (season, now = Date.now()) => season.status in STALLED_MS && now - Date.parse(jobStart(season)) > STALLED_MS[season.status];

export async function approve(season) {
  if (season.status !== 'ready') throw new Error('Only a ready season can be approved.');
  if (isFixing(season)) throw new Error('I’m still fixing a date. Try again in a minute.');
  if (!liveDates(season).length) throw new Error('Nothing here is ready to share yet.');
  season.status = 'live';
  season.approvedAt = new Date().toISOString();
  note(season, season.kept ? 'Approved, kept to the planner' : 'Approved and shared');
  return store.put(season);
}

// Dates the couple will see: validated ones only, in order.
export const liveDates = (season) => {
  const ok = new Set((season.results ?? []).filter((r) => r.ok).map((r) => r.date));
  return (season.draft?.dates ?? []).filter((d) => ok.has(d.date)).sort((a, b) => a.date.localeCompare(b.date));
};
const resultFor = (season, date) => season.results.find((r) => r.date === date);
// The plan's own guess-offs, without any that name a stop: places can be swapped in after they were written.
const ownFacts = (season) => {
  if (!season.facts?.length) return [];
  const names = (season.results ?? []).flatMap((r) => (r.stops ?? []).map((s) => s.name)).filter(Boolean);
  return season.facts.filter((f) => !namesPlace(f.q, names));
};
const guessOffs = (season, d) => {
  const i = liveDates(season).findIndex((x) => x.date === d.date);
  const sl = season.shortlist?.dates?.find((x) => x.date === d.date);
  const x = themeAsk(season, d);
  const themed = x ? [{ id: 'g3', qid: x.id, kind: 'fact', theme: THEMES[season.profile.theme].name, q: x.q, unit: x.unit, answer: x.answer, source: { title: x.source, url: x.url } }] : [];
  return [...guessOffsFor(d.date, season.progress.guessOffs, { own: ownFacts(season), home: season.profile.home, before: { index: i, stops: resultFor(season, d.date)?.stops, candidates: (sl?.slots ?? []).flatMap((x) => x.candidates ?? []), ids: players(season).map((p) => p.id) } }), ...themed];
};
// Guess-off wins per person, and the points they add to the shared total.
// Who plays guess-offs: the couple, or the organizer plus each guest (by their link key).
export const players = (season) => (onePhone(season.profile) ? [{ id: 'planner', name: 'Grown-ups' }, { id: 'partner', name: 'Kids' }] : isGroup(season)
  ? [{ id: 'planner', name: season.names?.planner || 'Organizer' }, ...(season.guests ?? []).map((g) => ({ id: g.key, name: g.name }))]
  : [{ id: 'planner', name: season.names?.planner || 'Player 1' }, { id: 'partner', name: season.names?.partner || 'Player 2' }]);
export function guessScore(season) {
  const ids = players(season).map((x) => x.id);
  const tally = Object.fromEntries(ids.map((k) => [k, 0])); let pts = 0;
  for (const d of liveDates(season)) {
    if (!season.progress.unlocked[d.date]) continue;
    for (const g of guessOffs(season, d)) {
      const rec = season.progress.guessOffs?.[`${d.date}:${g.id}`];
      const w = winners(rec, g.kind === 'fact' ? g.answer : rec?.actual ?? null, ids);
      if (w) { pts += GUESS_POINTS; w.forEach((k) => tally[k]++); }
    }
  }
  return { tally, pts };
}
const windowFor = (season, date) => season.shortlist.dates.find((d) => d.date === date);

// Plans made before the newer kinds of code keep the code they were sent.
const codeOf = (season, d) => (d.themed?.code ? themeCipher(d.keyword, d.date, season.profile.theme) : cipherFor(d.keyword, d.date, season.codes));

export const isSequence = (season) => season.profile?.clueStyle === 'sequence';
// Stage of a date right now, for both clue styles. 'sealed' = nothing to see yet.
export function stageOf(season, d, now = new Date()) {
  const w = windowFor(season, d.date);
  if (!isSequence(season)) return now >= scheduleFor(d.date, w.start, season.profile.timezone).clue ? 'cryptic' : 'sealed';
  return stageNow(stageTimes(d.date, w.start, season.profile.timezone), now);
}

// Answers are taken once the last clue is out: the easy one of three, or the only one.
const canAnswerAt = (seq, stage) => (seq ? stage === 'easy' : stage !== 'sealed');

// Most points this month could earn: every clue solved plus every challenge.
export function maxPoints(season) {
  return liveDates(season).reduce((n, d) => n + Math.max(UNLOCK_POINTS, (isSequence(season) && season.progress.unlocked[d.date] && STAGE_POINTS[season.progress.stage?.[d.date]]) || 0) + (d.challenges ?? []).reduce((m, c) => m + (c.points ?? 0), 0) + guessOffs(season, d).length * GUESS_POINTS, 0);
}

// Where the points came from, per date: the clue (by stage, minus hints), challenges, guess-offs.
// points() is the sum, so the total and the breakdown can never disagree.
export function pointsBreakdown(season) {
  const p = season.progress;
  const ids = players(season).map((x) => x.id);
  return liveDates(season).map((d) => {
    let clue = 0, guess = 0;
    if (isSequence(season)) { if (p.unlocked[d.date]) clue = STAGE_POINTS[p.stage?.[d.date] ?? 'cryptic'] ?? 0; }
    else { if (p.unlocked[d.date]) clue = UNLOCK_POINTS; if (p.hints[d.date]) clue -= HINT_COST; }
    const done = (d.challenges ?? []).filter((c, i) => p.challenges[`${d.date}:${i}`]);
    const challenges = done.reduce((n, c) => n + (c.points ?? 0), 0);
    if (p.unlocked[d.date]) for (const g of guessOffs(season, d)) {
      const rec = p.guessOffs?.[`${d.date}:${g.id}`];
      if (winners(rec, g.kind === 'fact' ? g.answer : rec?.actual ?? null, ids)) guess += GUESS_POINTS;
    }
    return { date: d.date, clue, challenges, challengesDone: done.length, challengesTotal: (d.challenges ?? []).length, guess, total: clue + challenges + guess,
      stage: p.unlocked[d.date] ? p.stage?.[d.date] ?? null : null };
  });
}
export function points(season) {
  return Math.max(0, pointsBreakdown(season).reduce((n, x) => n + x.total, 0));
}

// What the couple's browser receives. preview=true lets the planner see it as if every clue were open.
// Gifts: the giver writes a message and picks the day it opens. Until midnight that day (the season's time
// zone) the link shows only a wrapped gift: no title, no letter, no clues. It must open by the first clue.
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
export const giftOpensAt = (season) => (season.gift?.opensOn ? localAt(season.gift.opensOn, '00:00', season.profile.timezone) : null);
export const giftSealed = (season, now = new Date()) => { const at = giftOpensAt(season); return !!at && now < at; };
// The last day a gift may open: the day the first clue (or coded message) arrives.
export function giftLatest(season) {
  const tz = season.profile.timezone;
  const firsts = liveDates(season).map((d) => {
    const w = windowFor(season, d.date);
    return isSequence(season) ? stageTimes(d.date, w.start, tz).cipher : scheduleFor(d.date, w.start, tz).clue;
  }).sort((a, b) => a - b);
  if (!firsts.length) return null;
  const off = tz ? offsetFor(tz, firsts[0].toISOString().slice(0, 10)) : 0;
  return new Date(firsts[0].getTime() + off * 36e5).toISOString().slice(0, 10);
}

// A gift that should open after the first clue: move the whole month later by whole weeks, so every date
// keeps its weekday (opening hours were checked by weekday), then check every stop again. Only before
// anyone has started, at most 8 weeks, and only if every date that passed still passes.
export const MAX_SHIFT_WEEKS = 8;
const dayDiff = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);
export function giftShiftWeeks(season, opensOn) {
  const latest = giftLatest(season);
  return latest && opensOn > latest ? Math.ceil(dayDiff(latest, opensOn) / 7) : 0;
}
const started = (season) => !!season.progress?.opened || Object.keys(season.progress?.unlocked ?? {}).length > 0 || Object.keys(season.progress?.hints ?? {}).length > 0;
export function shiftSeason(season, weeks) {
  const by = weeks * 7;
  const map = (d) => shiftDays(d, by);
  const next = structuredClone(season);
  const pr = next.profile;
  pr.dates = pr.dates.map((d) => ({ ...d, date: map(d.date) }));
  next.shortlist.dates = next.shortlist.dates.map((d) => {
    const date = map(d.date);
    const m = Math.round(sunsetLocalMinutes(pr.home.lat, pr.home.lng, date, profileOffset(pr, date)));
    return { ...d, date, weather: null, ...(d.air ? { air: airFor(pr.home, { date }) } : {}), sunset: d.sunset ? `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` : d.sunset };
  });
  next.draft.dates = next.draft.dates.map((d) => ({ ...d, date: map(d.date) }));
  next.removed = (next.removed ?? []).map(map);
  if (next.push?.sent) next.push.sent = {}; // reminders go out again for the new days
  for (const m of ['overrides', 'fixes']) if (next[m]) next[m] = Object.fromEntries(Object.entries(next[m]).map(([d, x]) => [map(d), x]));
  delete next.weatherCheck; // old forecasts were for the old days
  revalidate(next);
  const was = new Map((season.results ?? []).map((r) => [shiftDays(r.date, by), r.ok]));
  const broke = next.results.filter((r) => was.get(r.date) && !r.ok);
  return { next, broke };
}

// The sealed letter's clue. Made from the answer itself, so letters already sent have one too.
function letterClue(season) {
  const w = String(season.draft?.opener?.keyword ?? '').trim().toUpperCase();
  return w ? `It has ${w.length} letters, starts with ${w[0]} and ends with ${w.at(-1)}.` : null;
}

export function coupleView(season, { now = new Date(), preview = false } = {}) {
  const p = season.progress;
  const theme = THEMES[season.profile.theme];
  const base = {
    title: season.draft?.title ?? `Your ${words(season.profile).many}`,
    vibe: season.profile.vibe ?? 'romantic',
    ...(season.profile.family ? { family: true, minors: hasMinors(season.profile), ...(onePhone(season.profile) ? { onePhone: season.profile.family.size } : {}) } : {}),
    timezone: season.profile.timezone ?? null,
    themeId: season.profile.theme,
    theme: { name: theme.name, palette: theme.palette, mascot: theme.mascot, confetti: theme.confetti, wrongAnswer: theme.wrongAnswer },
    mode: season.profile.mode,
    names: onePhone(season.profile) ? { planner: 'Grown-ups', partner: 'Kids' } : season.names,
    live: season.status === 'live' || preview,
    opened: p.opened || preview,
    opener: { teaser: season.draft?.opener?.teaser ?? '', clue: p.openerClue ? letterClue(season) : null },
    points: points(season),
    maxPoints: maxPoints(season),
    breakdown: pointsBreakdown(season),
    guessTally: guessScore(season).tally,
    favors: isGroup(season) ? null : favorView(season, guessScore(season).tally),
    players: players(season),
    me: isGroup(season) ? (season.viewerKey ?? 'planner') : null,
  };
  if (season.gift) {
    const sealed = !preview && giftSealed(season, now);
    const g = season.gift;
    base.gift = { from: g.from || season.names?.planner || '', to: g.to || season.names?.partner || '', opensOn: g.opensOn ?? null,
      opensAt: giftOpensAt(season)?.toISOString() ?? null, sealed, message: sealed ? null : g.message || '' };
    // Wrapped: show the gift tag only. Nothing about the plan leaves the server.
    if (sealed) return { ...base, title: 'A gift for you', opener: { teaser: '' }, opened: false, dates: [], breakdown: [], points: 0 };
  }
  if (!base.live) return { ...base, dates: [] };
  const dates = liveDates(season).map((d, idx) => {
    const win = windowFor(season, d.date);
    const wear = wearFor(season, d, now, preview);
    const seq = isSequence(season);
    const stage = preview ? (seq ? 'easy' : 'cryptic') : stageOf(season, d, now);
    const open = stage !== 'sealed';
    const sched = scheduleFor(d.date, win.start, season.profile.timezone);
    const dayOpen = preview || now >= sched.place;
    const solved = !!p.unlocked[d.date];
    // Safety net: a couple who never cracks it still gets the place in time to leave.
    const autoAt = sched.auto;
    const auto = !preview && now >= autoAt;
    const unlocked = (solved || auto) && dayOpen; // solving early banks points; the place still waits for the day
    const view = {
      date: d.date, start: win.start, end: win.end, sequence: seq, stage,
      opensAt: (seq ? sched.riddle : sched.clue).toISOString(), placeAt: sched.place.toISOString(), morning: sched.morning,
      ...(seq ? {} : { times: { cryptic: sched.clue.toISOString() } }),
      canAnswer: !solved && canAnswerAt(seq, stage),
      teaser: d.teaser, open, solved, unlocked, hintUsed: !!p.hints[d.date],
      autoAt: autoAt.toISOString(), canGiveUp: !preview && !solved && !auto && dayOpen && canAnswerAt(seq, stage),
      solvedStage: solved ? (p.stage?.[d.date] ?? 'cryptic') : null,
      solvedBy: solved ? p.solvedBy?.[d.date] ?? null : null,
      ...(wear ? { weather: wear } : {}),
    };
    const drop = open || unlocked ? dropFor(season, d) : null;
    if (drop) view.drop = drop;
    if (seq) {
      const t = stageTimes(d.date, win.start, season.profile.timezone);
      view.times = { cipher: t.cipher.toISOString(), cryptic: t.cryptic.toISOString(), easy: t.easy.toISOString() };
      view.stagePoints = STAGE_POINTS;
      if (open) view.cipher = { text: codeOf(season, d).text }; // the code alone: no method, no name
      if (open) view.answerLength = norm(d.keyword).length;
      if (['cryptic', 'easy'].includes(stage) || unlocked) view.clue = d.clue;
      if (stage === 'easy') view.hint = d.hint;
    } else {
      if (open) { view.clue = d.clue; view.answerLength = norm(d.keyword).length; }
      if (open && p.hints[d.date]) view.hint = d.hint;
      if (preview && season.profile.mode !== 'B' && !p.hints[d.date]) view.previewHint = d.hint;
    }
    // The riddle can come as a word search or mini crossword instead (the riddle text stays as a fallback).
    if (view.clue && !unlocked) { const pz = puzzleFor(season.profile.puzzleStyle, idx, d.keyword, d.date, !!season.profile.family); if (pz) view.puzzle = pz; }
    if (unlocked) {
      const r = resultFor(season, d.date);
      const { stops, step, reached } = stepsView(p.steps?.[d.date], r.stops, chosen(season, d.date), stepCtx(season, d.date, now, preview));
      view.stops = stops;
      view.step = step; // null: the whole plan is showing
      const spots = new Map((win.bonus ?? []).map((b) => [b.key, b]));
      // A challenge or game for a later stop would give it away, so each waits for its stop. `index` is its saved number.
      const cands = chosen(season, d.date);
      const where = challengeStops(d.challenges, r.stops, cands.map((c) => c?.category));
      view.challenges = (d.challenges ?? []).map((c, i) => {
        const spot = c.bonusKey ? spots.get(c.bonusKey) : null;
        return {
          index: i, stop: where[i], text: c.text, points: c.points, capture: spot ? 'photo' : ['photo', 'video'].includes(c.capture) ? c.capture : null, done: !!p.challenges[`${d.date}:${i}`],
          ...(c.game ? { game: c.game } : {}),
          ...(spot ? { bonus: { name: spot.name, mapsUrl: spot.mapsUrl ?? (spot.lat != null ? `https://www.google.com/maps/search/?api=1&query=${spot.lat},${spot.lng}` : null) } } : {}),
        };
      }).filter((c) => !step || c.stop <= reached);
      view.guessOffs = guessOffs(season, d).filter((g) => !step || (g.id === 'g3' ? reached >= r.stops.length - 1 : reached >= 0 && !namesLater(g.q, r.stops, reached))) // the theme's own waits for the last stop
        .map((g) => guessView(g, p.guessOffs?.[`${d.date}:${g.id}`], players(season).map((x) => x.id)));
      view.verdict = p.verdicts?.[d.date] ?? null;
      view.over = now >= localAt(d.date, win.end, season.profile.timezone);
    }
    return view;
  });
  // Once every date is behind them the places are known, so the town can fill in the next signup.
  if (!preview && dates.length > 0 && dates.every((d) => d.over)) Object.assign(base, { town: season.profile.label ?? null, themesToTry: themesToTry(season) });
  const allDone = dates.length > 0 && dates.every((d) => d.unlocked);
  base.sequence = isSequence(season);
  base.timezone = season.profile.timezone ?? null;
  if (isGroup(season)) { base.group = { size: season.profile.party.size, names: [season.names?.planner, ...(season.guests ?? []).map((g) => g.name)].filter(Boolean) }; base.viewer = season.viewer ?? null; }
  return { ...base, dates, finale: allDone ? season.draft.finale : null };
}

// The chosen place for each stop, as the shortlist describes it.
function chosen(season, date) {
  const slots = windowFor(season, date)?.slots ?? [];
  return (resultFor(season, date)?.stops ?? []).map((st, i) => slots[i]?.candidates?.find((c) => c.key === st.venueId || c.venueId === st.venueId) ?? null);
}
const stepCtx = (season, date, now, free = false) => ({ date, tz: season.profile.timezone, now, free, solved: !!season.progress.unlocked[date], over: !free && isOver(season, date, now) });
const placeOpen = (season, date, now) => {
  const t = scheduleFor(date, windowFor(season, date).start, season.profile.timezone);
  return now >= t.auto || (!!season.progress.unlocked[date] && now >= t.place);
};

// On the date: "We're here", "What's next?", skip a stop, or show the whole plan. See steps.js.
export async function takeStep(season, date, input = {}, now = new Date()) {
  const d = liveDates(season).find((x) => x.date === date);
  if (season.status !== 'live' || !d || !placeOpen(season, date, now)) return { ok: false, reason: 'not-open' };
  const was = season.progress.steps?.[date];
  const r = stepAction(was, resultFor(season, date).stops, { act: input.act, stop: input.stop }, stepCtx(season, date, now));
  if (!r.ok) return { ok: false, reason: r.reason };
  if (r.rec !== was) { (season.progress.steps ??= {})[date] = r.rec; await store.put(season); }
  return { ok: true, reason: null };
}

// Release times for a date, shaped like the couple view so both pages label them the same way.
function releaseFields(season, date, win) {
  if (!win?.start) return {};
  const t = scheduleFor(date, win.start, season.profile.timezone);
  const seq = isSequence(season);
  return { sequence: seq, morning: t.morning, opensAt: (seq ? t.riddle : t.clue).toISOString(), placeAt: t.place.toISOString(), autoAt: t.auto.toISOString(),
    times: seq ? { cipher: t.code.toISOString(), cryptic: t.riddle.toISOString(), easy: t.easy.toISOString() } : { cryptic: t.clue.toISOString() } };
}

// The planner page gets the signup answers, not the lists of what they liked and where they've been.
const publicProfile = ({ moreOf, lessOf, did, been, hadAnswers, lastKinds, ...rest }) => rest;
// What this plan took from an earlier one. When the planner is surprised too, only that it did: a liked
// kind of date is likely to be in the plan, so naming it would be a spoiler.
function learnedView(season) {
  const l = season.learned;
  if (!l || !(l.moreOf.length || l.lessOf.length || l.been.length)) return null;
  return season.profile.mode === 'B' ? { moreOf: [], lessOf: [], been: false, hidden: true } : { moreOf: l.moreOf, lessOf: l.lessOf, been: l.been.length > 0, hidden: false };
}

// What was done about a date that failed: fixed automatically, or used anyway for the planner's own reason.
function repairFields(season, r) {
  const f = season.fixes?.[r.date], o = season.overrides?.[r.date];
  return {
    fix: f?.outcome ? { outcome: f.outcome, why: problems(season, f.why ?? []) } : null,
    canOverride: overrideKind(season, r.date),
    override: r.ok && o && (r.accepted || o.farther) ? { reason: o.reason, farther: !!o.farther, accepted: problems(season, r.accepted ?? []) } : null,
  };
}

// The checker's notes start with the place they're about. A planner who is surprised too gets the note without it.
// Matched by what each note says, so a new kind of note can't slip a name through.
const UNNAMED = [
  [/no hours listed/, 'An outdoor stop has no published hours.'],
  [/needs a confirmed show/, 'One stop depends on a show we couldn’t confirm.'],
  [/optional spending$/, 'Buying something at one of the stops is optional.'],
  [/ticket price unknown$/, 'One ticket has no published price.'],
  [/venue location|listing not refreshed/, 'One stop’s listing may be out of date.'],
];
const unnamed = (warnings) => [...new Set(warnings.flatMap((w) => {
  if (/^bonus spots without/.test(w)) return [];
  if (/^(far trip|no easier hint|none of the couple's keywords)/.test(w)) return [w]; // about the date, not a place
  return [UNNAMED.find(([re]) => re.test(w))?.[1] ?? 'One stop has a detail we couldn’t confirm.'];
}))];

// The planner's view. Mode B: the buyer is surprised too, so no venues or answers here.
export function plannerView(season) {
  const surprised = season.profile.mode === 'B';
  return {
    id: season.id,
    status: season.status,
    error: season.error ?? null,
    log: season.log.slice(-12),
    startedAt: jobStart(season),
    stalled: isStalled(season),
    restarted: !!season.restarted,
    profile: publicProfile(season.profile),
    learned: learnedView(season),
    names: season.names,
    kept: !!season.kept,
    canKeep: canKeep(season),
    allOver: season.status === 'live' && liveDates(season).length > 0 && liveDates(season).every((d) => new Date() >= localAt(d.date, windowFor(season, d.date).end, season.profile.timezone)),
    // Planner reminders are about booking and weather. Once a date is locked or has begun, neither has more to say.
    remindersLeft: season.status === 'live' && liveDates(season).some((d) => !lockedReason(season, d.date) && new Date() < localAt(d.date, windowFor(season, d.date).start, season.profile.timezone)),
    anyOver: season.status === 'live' && liveDates(season).some((d) => new Date() >= localAt(d.date, windowFor(season, d.date).end, season.profile.timezone)),
    coupleToken: season.status === 'live' && !season.kept ? season.coupleToken : null,
    guestLinks: season.status === 'live' ? guestLinks(season) : [],
    usage: usageFor(season),
    planPick: season.planPick?.plan ?? null,
    gift: season.gift ?? null,
    giftLatest: season.draft ? giftLatest(season) : null,
    giftCanShift: !started(season),
    buyer: season.profile.buyer ?? null,
    toast: season.status === 'live' && !season.kept ? { points: points(season), max: maxPoints(season), breakdown: pointsBreakdown(season), vibe: season.profile.vibe, group: isGroup(season) } : null,
    themesToTry: themesToTry(season),
    group: isGroup(season) ? { size: season.profile.party.size } : null,
    request: season.status === 'awaiting-draft' ? season.request : null,
    title: season.draft?.title ?? null,
    surprised,
    // Failed dates are fixed on their own: `fixing` names the ones being worked on, `needsFix` asks the page to start.
    fixing: isFixing(season) ? season.fixing.dates.filter((d) => !season.fixes?.[d]?.outcome) : null,
    needsFix: !isFixing(season) && !!completion() && datesToFix(season).length > 0,
    dates: shownResults(season).map((r) => {
      const d = season.draft.dates.find((x) => x.date === r.date) ?? {};
      const win = windowFor(season, r.date) ?? {};
      return {
        date: r.date, start: win.start, end: win.end, ok: r.ok, ...releaseFields(season, r.date, win), errors: problems(season, r.errors), warnings: surprised ? unnamed(r.warnings) : r.warnings,
        ...repairFields(season, r),
        template: win.templateName ?? d.template,
        unplanned: !win.template, // no places found: there's nothing to edit yet, only a time or day to change
        farTrip: !!win.farTrip, needsApproval: !!win.needsApproval,
        locked: lockedReason(season, r.date),
        // A kept plan has no partner page, so its "How was it?" is asked here.
        ...(season.kept && season.status === 'live' && r.ok ? { over: isOver(season, r.date), verdict: season.progress?.verdicts?.[r.date] ?? null } : {}),
        solved: !!season.progress?.unlocked?.[r.date],
        ...(surprised ? {} : {
          teaser: d.teaser, clue: d.clue, hint: d.hint, keyword: d.keyword, teaserMayBeStale: !!d.teaserMayBeStale,
          cipher: isSequence(season) ? codeOf(season, d) : null,
          stops: (d.stops ?? []).map((st, i) => {
            const slot = win.slots?.[i];
            const v = slot?.candidates.find((c) => c.key === st.venueId || c.venueId === st.venueId) ?? {};
            return {
              name: v.name, address: v.address, arrive: st.arrive, leave: st.leave, whatToDo: st.whatToDo, mapsUrl: v.mapsUrl ?? null,
              role: slot?.role ?? null,
              alternatives: lockedReason(season, r.date) ? [] : swapOptions(season, r.date, i),
            };
          }),
          dress: dressNote(season, d),
          bookingTasks: d.bookingTasks ?? [], prepTasks: d.prepTasks ?? [],
          bonus: (d.challenges ?? []).filter((c) => c.bonusKey).map((c) => {
            const spot = (win?.bonus ?? []).find((b) => b.key === c.bonusKey);
            return { name: spot?.name ?? 'A spot nearby', fromYou: spot?.source === 'planner', text: c.text, points: c.points };
          }),
        }),
      };
    }),
    removed: (season.removed ?? []).map((date) => { const w = windowFor(season, date) ?? {}; return { date, start: w.start, end: w.end, template: w.templateName }; }),
    canRewrite: !!completion(),
    // In both-surprised mode the planner doesn't see places either, so the weather note names none.
    weather: Object.fromEntries(Object.entries(weatherNotes(season)).map(([k, w]) => [k, surprised ? { ...w, outdoor: w.outdoor.map(({ i }) => ({ i })) } : w])),
    opener: surprised ? null : season.draft?.opener ?? null,
  };
}

// Guesses are rate-limited per season so the keyword can't be brute-forced.
function allowGuess(season, now = Date.now()) {
  season.progress.guesses = season.progress.guesses.filter((t) => now - t < 36e5);
  if (season.progress.guesses.length >= MAX_GUESSES_PER_HOUR * (isGroup(season) ? Math.ceil(season.profile.party.size / 2) : 1)) return false;
  season.progress.guesses.push(now);
  return true;
}

// "We're stuck": open the place for no points, but only on the day once the last clue is out.
export async function giveUp(season, date, now = new Date()) {
  if (season.status !== 'live') return { ok: false, reason: 'not-live' };
  if (date === 'opener') { // the letter is worth no points and names no place, so it can be revealed any time
    if (giftSealed(season, now)) return { ok: false, reason: 'gift-sealed' };
    season.progress.opened = true;
    await store.put(season);
    return { ok: true, reason: null, revealed: true, answer: season.draft?.opener?.keyword ?? null };
  }
  const d = liveDates(season).find((x) => x.date === date);
  if (!d) return { ok: false, reason: 'no-such-date' };
  if (season.progress.unlocked[d.date]) return { ok: true, reason: null };
  const sched = scheduleFor(d.date, windowFor(season, d.date).start, season.profile.timezone);
  if (now < sched.place || !canAnswerAt(isSequence(season), stageOf(season, d, now))) return { ok: false, reason: 'not-yet' };
  season.progress.unlocked[d.date] = now.toISOString();
  (season.progress.steps ??= {})[d.date] ??= newSteps(now);
  (season.progress.stage ??= {})[d.date] = 'revealed';
  await store.put(season);
  return { ok: true, reason: null, revealed: true };
}

export async function tryUnlock(season, which, guess, now = new Date()) {
  if (season.status !== 'live') return { ok: false, reason: 'not-live' };
  if (!allowGuess(season, now.getTime())) { await store.put(season); return { ok: false, reason: 'slow-down' }; }
  let right;
  if (giftSealed(season, now)) return { ok: false, reason: 'gift-sealed' };
  if (which === 'opener') {
    right = norm(guess) === norm(season.draft.opener?.keyword);
    if (right) season.progress.opened = true;
  } else {
    const d = liveDates(season).find((x) => x.date === which);
    if (!d) return { ok: false, reason: 'no-such-date' };
    const stage = stageOf(season, d, now);
    if (season.progress.unlocked[d.date]) return { ok: true, reason: null };
    if (!canAnswerAt(isSequence(season), stage)) return { ok: false, reason: 'not-open' };
    right = norm(guess) === norm(d.keyword);
    if (right) {
      season.progress.unlocked[d.date] = now.toISOString();
      (season.progress.steps ??= {})[d.date] ??= newSteps(now);
      if (season.viewer) (season.progress.solvedBy ??= {})[d.date] = season.viewer;
      (season.progress.stage ??= {})[d.date] = stage;
    }
    if (right && isSequence(season)) {
      await store.put(season);
      return { ok: true, reason: null, stage, points: STAGE_POINTS[stage], early: now < scheduleFor(d.date, windowFor(season, d.date).start, season.profile.timezone).place };
    }
  }
  await store.put(season);
  return { ok: right, reason: right ? null : 'wrong' };
}

// The page carries a preview's steps back and forth, so nothing in them is trusted.
function cleanSteps(x, total) {
  const n = Number(x?.open);
  const open = Number.isInteger(n) && n > 0 ? Math.min(n, total - 1) : 0;
  const t = new Date().toISOString();
  return { ...newSteps(), open, here: x?.here?.[open] ? { [open]: t } : {}, skipped: (Array.isArray(x?.skipped) ? x.skipped : []).filter(Number.isInteger).slice(0, 10), ...(x?.all === true ? { all: true } : {}), ...(x?.done === true ? { done: true } : {}) };
}

// Preview: the planner tries the couple's view. Nothing is saved. A right answer (or Reveal anyway)
// opens that date's itinerary in the returned view; when the planner is being surprised too (mode B)
// the place stays hidden even in preview.
export function previewGuess(season, date, guess, { reveal = false, revealed = [], steps = {}, step = null } = {}) {
  const d = liveDates(season).find((x) => x.date === date);
  if (!d) return { ok: false, reason: 'no-such-date' };
  const right = norm(guess) === norm(d.keyword);
  const surprised = season.profile.mode === 'B';
  const open = new Set(revealed.filter((x) => liveDates(season).some((y) => y.date === x)));
  // A date they've really opened can be stepped through here too.
  if ((right || reveal || (step && season.progress.unlocked[date])) && (!surprised || season.progress.unlocked[date])) open.add(date);
  const copy = structuredClone(season);
  copy.progress.steps = { ...season.progress.steps };
  for (const x of open) {
    copy.progress.steps[x] = cleanSteps(steps?.[x] ?? season.progress.steps?.[x], resultFor(season, x).stops.length);
    if (step && x === date) {
      const t = stepAction(copy.progress.steps[x], resultFor(season, x).stops, step, stepCtx(copy, x, new Date(), true));
      if (t.ok) copy.progress.steps[x] = t.rec;
    }
    copy.progress.unlocked[x] = new Date().toISOString(); (copy.progress.stage ??= {})[x] = isSequence(season) ? 'easy' : 'cryptic';
  }
  return { steps: copy.progress.steps, ok: right, reason: right ? null : reveal ? 'revealed' : 'wrong', surprised, revealed: [...open], view: coupleView(copy, { preview: true }) };
}

export async function useHint(season, date, now = new Date()) {
  if (date === 'opener') { // free: the letter is worth no points
    if (season.status !== 'live' || giftSealed(season, now) || !letterClue(season)) return false;
    season.progress.openerClue = true;
    await store.put(season);
    return true;
  }
  const d = liveDates(season).find((x) => x.date === date);
  if (!d || season.status !== 'live') return false;
  const st = stageOf(season, d, now);
  if (isSequence(season) || st === 'sealed') return false; // three clues are the hints, each at its own time
  season.progress.hints[date] = true;
  await store.put(season);
  return true;
}

// A Guess-off: who is 'planner' or 'partner' (names on the couple page). Guesses lock once both are in.
export async function guessOff(season, date, id, input = {}) {
  const d = liveDates(season).find((x) => x.date === date);
  const g = d && season.progress.unlocked[date] && guessOffs(season, d).find((x) => x.id === id);
  if (!g) return { ok: false, error: 'Not open yet.' };
  const n = Number(input.value);
  if (!input.close && (!Number.isFinite(n) || n < 0 || n > 1e7)) return { ok: false, error: 'A number, please.' };
  season.progress.guessOffs ??= {};
  const rec = (season.progress.guessOffs[`${date}:${id}`] ??= { guesses: {} });
  const ids = players(season).map((x) => x.id);
  const done = doneGuessing(rec, ids);
  if (input.close) {
    if (!isGroup(season) || ids.filter((k) => rec.guesses[k] != null).length < 2) return { ok: false, error: 'At least 2 guesses first.' };
    rec.closed = true;
  } else if (input.settle) {
    if (g.kind !== 'later' || !done) return { ok: false, error: 'Everyone’s guesses first.' };
    rec.actual = Math.round(n * 100) / 100;
  } else {
    // In a group your link says who you are; couples pick on a shared page.
    const who = isGroup(season) ? (season.viewerKey ?? 'planner') : input.who;
    if (!ids.includes(who)) return { ok: false, error: 'Who is guessing?' };
    if (done || rec.guesses[who] != null) return { ok: false, error: 'That guess is locked in.' };
    rec.guesses[who] = Math.round(n * 100) / 100;
    if (g.qid) rec.q = g.qid; // keeps this question under this guess
  }
  await store.put(season);
  return { ok: true };
}

export async function favor(season, input) {
  if (isGroup(season)) return { ok: false, error: 'Favors are for two.' };
  const r = favorAction(season, guessScore(season).tally, input);
  if (r.ok) await store.put(season);
  return r;
}

export async function toggleChallenge(season, date, index) {
  const d = liveDates(season).find((x) => x.date === date);
  if (!d || !season.progress.unlocked[date] || !d.challenges?.[index]) return false;
  const k = `${date}:${index}`;
  season.progress.challenges[k] = !season.progress.challenges[k];
  await store.put(season);
  return true;
}

export const isOver = (season, date, now = new Date()) => now >= localAt(date, windowFor(season, date).end, season.profile.timezone);
const kindOf = (season, d) => windowFor(season, d.date)?.templateName ?? d.template;
// Dates behind them, oldest first: the kind of date, where they went, and what they said about it.
// The kinds of date in a plan, past and still ahead.
export const plannedKinds = (season) => [...new Set(liveDates(season).map((d) => kindOf(season, d)).filter(Boolean))];

export function pastDates(season, now = new Date()) {
  if (season.status !== 'live') return [];
  return liveDates(season).filter((d) => isOver(season, d.date, now) || season.progress?.verdicts?.[d.date]).map((d) => {
    const over = isOver(season, d.date, now);
    const slots = windowFor(season, d.date).slots ?? [];
    const venues = over ? (d.stops ?? []).map((st, i) => slots[i]?.candidates?.find((c) => c.key === st.venueId || c.venueId === st.venueId)?.venueId) : [];
    return { date: d.date, over, kind: kindOf(season, d), verdict: season.progress?.verdicts?.[d.date] ?? null, venues: venues.filter((v) => v && v !== 'home') };
  });
}

// After a date: more of this, or less? Feeds the next plans (profile.moreOf / lessOf, by date type).
// A date nobody solved opens by itself, so being over counts too.
export async function setVerdict(season, date, verdict, now = new Date()) {
  const d = liveDates(season).find((x) => x.date === date);
  if (!d || season.status !== 'live' || !['more', 'less', null].includes(verdict)) return false;
  if (!season.progress.unlocked[date] && !isOver(season, date, now)) return false;
  (season.progress.verdicts ??= {})[date] = verdict;
  const kind = kindOf(season, d);
  const pr = season.profile;
  pr.moreOf = (pr.moreOf ?? []).filter((k) => k !== kind);
  pr.lessOf = (pr.lessOf ?? []).filter((k) => k !== kind);
  if (verdict === 'more') pr.moreOf.push(kind);
  if (verdict === 'less') pr.lessOf.push(kind);
  await store.put(season);
  return true;
}

export const AGE_RANGES = ['18–24', '25–34', '35–44', '45–54', '55–64', '65+'];

// Season-level settings from the planner page: how clues arrive, and the couple's age ranges.
export async function updateSettings(season, input = {}) {
  const changed = [];
  if ('clueStyle' in input) {
    if (!['single', 'sequence'].includes(input.clueStyle)) return { ok: false, error: 'Unknown clue style.' };
    season.profile.clueStyle = input.clueStyle; changed.push(`clues: ${input.clueStyle}`);
  }
  if ('keep' in input) {
    if (input.keep === true) {
      if (!canKeep(season)) return { ok: false, error: season.gift ? 'A gift needs a link. Remove the gift first.' : 'This one can’t be kept to yourself: they’re already part of it.' };
      season.kept = true;
    } else delete season.kept;
    changed.push(season.kept ? 'kept to the planner' : 'clues for the partner');
  }
  if ('puzzleStyle' in input) {
    if (!PUZZLE_KEYS.includes(input.puzzleStyle)) return { ok: false, error: 'Unknown puzzle style.' };
    season.profile.puzzleStyle = input.puzzleStyle; changed.push(`puzzles: ${input.puzzleStyle}`);
  }
  if ('gift' in input) {
    if (input.gift === null) { delete season.gift; changed.push('gift removed'); }
    else {
      if (season.kept) return { ok: false, error: 'A gift needs a link. Choose “Send them a link” first.' };
      const g = input.gift ?? {};
      const opensOn = g.opensOn ? String(g.opensOn) : null;
      if (opensOn && !ISO_DAY.test(opensOn)) return { ok: false, error: 'Pick a day for it to open.' };
      const weeks = opensOn ? giftShiftWeeks(season, opensOn) : 0;
      if (weeks) {
        const n = liveDates(season).length;
        if (started(season)) return { ok: false, error: 'They’ve already started, so the days can’t move now. Pick an earlier day, or leave it empty.' };
        if (weeks > MAX_SHIFT_WEEKS) return { ok: false, error: `That’s more than ${MAX_SHIFT_WEEKS} weeks away. Pick an earlier day.` };
        const first = shiftDays(liveDates(season)[0].date, weeks * 7);
        if (!g.shift) return { ok: false, needsShift: { weeks, first, dates: n }, error: `To open then, every date moves ${weeks} week${weeks > 1 ? 's' : ''} later (same weekdays), so the first one is ${first}.` };
        const { next, broke } = shiftSeason(season, weeks);
        if (broke.length) return { ok: false, error: `Moving would break ${broke.map((r) => r.date).join(', ')}: ${plain(broke[0].errors[0] ?? "a check fails").replace(/\.$/, "")}. Pick an earlier day.` };
        Object.assign(season, next);
        changed.push(`gift: dates moved ${weeks} week(s) later`);
      }
      const message = String(g.message ?? '').trim().slice(0, 600);
      season.gift = { from: clip(g.from), to: clip(g.to), message, opensOn };
      changed.push('gift saved');
    }
  }
  if ('planPick' in input) {
    // Pricing test: which plan would they pick after the pilot? Recorded, never charged.
    if (!PLAN_IDS.includes(input.planPick)) return { ok: false, error: 'Unknown plan.' };
    season.planPick = { plan: input.planPick, at: new Date().toISOString() };
    await store.flag('plans', season.id).catch(() => {});
    changed.push(`plan pick: ${input.planPick}`);
  }
  if ('vibe' in input) {
    if (!['friends', 'playful', 'romantic'].includes(input.vibe)) return { ok: false, error: 'Unknown vibe.' };
    if (season.profile.family && input.vibe !== 'friends') return { ok: false, error: 'Family adventures stay platonic.' };
    if (isGroup(season) && input.vibe !== 'friends') return { ok: false, error: 'Group adventures stay platonic.' };
    const was = circleOf(season.profile);
    season.profile.vibe = input.vibe; if (input.vibe === 'friends') season.profile.spice = 'sweet';
    // A partner's tastes don't follow into a friends plan, or the other way round.
    if (season.learned && circleOf(season.profile) !== was) {
      const said = (v) => [...new Set(pastDates(season).filter((x) => x.verdict === v).map((x) => x.kind))];
      delete season.learned;
      Object.assign(season.profile, { moreOf: said('more'), lessOf: said('less'), did: [], been: [], hadAnswers: [], lastKinds: [] });
    }
    changed.push(`vibe: ${input.vibe}`);
  }
  if ('ages' in input) {
    const pick = (v) => (AGE_RANGES.includes(v) ? v : null);
    const ages = { planner: pick(input.ages?.planner), partner: pick(input.ages?.partner) };
    season.profile.ages = ages.planner || ages.partner ? ages : null; changed.push('ages');
  }
  if (!changed.length) return { ok: false, error: 'Nothing to change.' };
  season.log.push({ at: new Date().toISOString(), msg: `Settings: ${changed.join(', ')}` });
  await store.put(season);
  return { ok: true };
}

const calendarArgs = (season, version) => {
  if (version === 'planner' && season.profile.mode === 'B') version = 'couple';
  if (version === 'planner' && season.kept) version = 'kept';
  return [season.profile, season.shortlist, season.draft, season.results, version];
};
export const calendarFor = (season, version) => seasonIcs(...calendarArgs(season, version));
// One date as a filled-in Google Calendar entry, or null when it isn't on the calendar.
export function googleCalendarFor(season, version, date) {
  const e = seasonEvents(...calendarArgs(season, version)).find((x) => x.date === date);
  return e ? googleUrl(e) : null;
}

// Dates as the reminder job needs them: couple-visible dates with their time window.
export const reminderDates = (season, now = new Date()) => liveDates(season).map((d) => {
  const w = windowFor(season, d.date);
  const w7 = wearFor(season, d, now);
  const wear = [w7?.text, w7?.dress].filter(Boolean).join(' ');
  return { date: d.date, start: w.start, end: w.end, ...(wear ? { wear } : {}),
    ...(season.status === 'live' && placeOpen(season, d.date, now) ? { stopNudges: stopNudges(season.progress.steps?.[d.date], resultFor(season, d.date).stops, stepCtx(season, d.date, now)) } : {}) };
});

// list 'subs' = the couple's devices, 'plannerSubs' = the planner's.
export async function subscribe(season, sub, list = 'subs') {
  if (season.status !== 'live' || !addSubscription(season, sub, list)) return false;
  await store.put(season);
  await store.flag('push', season.id);
  return true;
}

export async function unsubscribe(season, endpoint, list = 'subs') {
  removeSubscription(season, String(endpoint ?? ''), list);
  await store.put(season);
}

// The planner deletes the whole season: dates, clues, calendar feed, reminders, photos and feedback. No undo.
// Its backup copies go first: if that fails, this throws and the plan stays, so "deleted" is never half true.
export async function deleteSeason(season, v = vault) {
  await v?.remove(season.id);
  await store.remove(season);
  await v?.remove(season.id).catch(() => {}); // again, in case the daily backup was copying this plan just now
  return { ok: true };
}

export const byPlannerToken = (t) => store.byToken('plannerToken', t);
// Guest links are "<group token>~<personal key>". The key says who is looking; it is kept off the saved
// season (non-enumerable), so a save never writes it back.
export async function byCoupleToken(t) {
  const [base, key] = String(t ?? '').split('~');
  const s = await store.byToken('coupleToken', base);
  if (s?.kept) return null; // the one door to everything a partner can reach
  if (!s || key === undefined) return s;
  const guest = (s.guests ?? []).find((g) => g.key === key);
  if (!guest) return null;
  Object.defineProperty(s, 'viewer', { value: guest.name, enumerable: false, configurable: true });
  Object.defineProperty(s, 'viewerKey', { value: guest.key, enumerable: false, configurable: true });
  return s;
}
export const guestLinks = (season) => (season.guests ?? []).map((g) => ({ name: g.name, path: `/s/${season.coupleToken}~${g.key}` }));
export const newId = () => randomUUID();
