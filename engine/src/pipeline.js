// One entry point for the app: signup answers -> profile -> shortlist -> AI draft -> validated season.
import { createHash, randomUUID } from 'node:crypto';
import { addBonusSpots } from './bonus.js';
import { radiusKm } from './geo.js';
import { buildShortlist } from './shortlist.js';
import { SYSTEM, userMessage } from './prompt.js';
import { validateSeason } from './validate.js';
import { repeatedAnswers, askFresh, withPuzzle, hadBefore } from './answers.js';
import { seasonIcs } from './ics.js';
import { geocode, needsState, forecastFor } from './places.js';
import { THEMES } from './themes.js';
import { costSoFar } from './dfs.js';
import { firecrawlCredits } from './firecrawl.js';
import { NO_SPEND, familyFrom, hasMinors, latestEnd, endsTooLate } from './family.js';

export { geocode, needsState, THEMES, seasonIcs, validateSeason, hadBefore };

const SPEND = ['restaurants', 'coffee-dessert', 'drinks', 'movies', 'museums', 'shows', 'activities', 'active', 'classes', 'wellness', 'attractions', 'shopping'];
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

// Check and normalise what the buyer typed. Throws a list of plain-English problems.
export const AGE_RANGES = ['18–24', '25–34', '35–44', '45–54', '55–64', '65+'];

const clock = (t) => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`; };

export function profileFromSignup(input, place) {
  const p = [];
  const dates = (input.dates ?? []).filter((d) => d?.date);
  if (!['A', 'B'].includes(input.mode)) p.push('Choose who plans: one of you (A) or both surprised (B).');
  if (!place) p.push(needsState(input.area) ? 'Add the state to your city, like “Spring, TX”, or use a ZIP code.' : 'We couldn’t find that place. Check the city and state, or use a ZIP code.');
  if (dates.length < 1 || dates.length > MAX_OFFERED) p.push(`Pick between 1 and ${MAX_OFFERED} days.`);
  for (const d of dates) {
    if (!ISO.test(d.date) || !HHMM.test(d.start) || !HHMM.test(d.end)) p.push(`Date ${d.date}: needs a day, a start and an end time.`);
    else if (d.end <= d.start) p.push(`Date ${d.date}: the end time must be after the start.`);
    else if (Date.parse(d.date) < Date.now() - 864e5) p.push(`Date ${d.date} is in the past.`);
  }
  // Family: input.family = { youngest }, input.familySize counts the planner.
  const family = familyFrom(input.family, Number(input.familySize) || 2);
  if (input.family && !family) p.push('Tell us how old the youngest person is.');
  const withMinors = hasMinors({ family });
  if (withMinors && input.mode === 'B') p.push('With anyone under 18, an adult sees the plan first.');
  const late = dates.filter((d) => HHMM.test(d.end ?? '') && endsTooLate({ family }, d.end));
  if (late.length) p.push(`With the youngest you picked, plans end by ${clock(latestEnd({ family }))}. Change the time on ${late.map((d) => d.date).join(', ')}.`);
  const minutes = Number(input.travelMinutes);
  if (!(minutes >= 5 && minutes <= 60)) p.push('Everyday travel must be between 5 and 60 minutes.');
  const farMinutes = input.farMinutes ? Number(input.farMinutes) : minutes;
  if (farMinutes < minutes || farMinutes > 180) p.push('A day trip must be longer than everyday travel and under 3 hours.');
  const keywords = (input.keywords ?? []).map((k) => String(k).trim()).filter(Boolean).slice(0, 20); // up to 20 inside jokes and special words
  // Places the planner wants worked in as bonus photo stops ("the You Are Loved bench").
  const bonusSpots = (input.bonusSpots ?? []).map((k) => String(k).trim().slice(0, 80)).filter(Boolean).slice(0, 6).map((name) => ({ name }));
  if (keywords.some((k) => k.length > 30)) p.push('Keep each keyword under 30 characters.');
  if (p.length) { const e = new Error(p.join(' ')); e.problems = p; throw e; }

  return {
    id: input.id ?? randomUUID().slice(0, 8),
    label: place.label,
    areaType: place.areaType,
    home: { lat: place.lat, lng: place.lng, label: place.label },
    timezone: place.timezone,
    travel: { minutes, mode: input.travelMode === 'transit' ? 'transit' : 'car', farMinutes, farTripsPerMonth: Math.min(Number(input.farTripsPerMonth ?? 1), 4) },
    mode: input.mode,
    budget: ['free', 'low', 'mid', 'high'].includes(input.budget) ? input.budget : 'mid',
    spendOn: input.budget === 'free' ? [] : (input.spendOn ?? SPEND).filter((s) => SPEND.includes(s) && !(family && NO_SPEND[family.youngest].includes(s))),
    interests: (input.interests ?? []).slice(0, 8),
    keywords,
    bonusSpots,
    difficulty: ['easy', 'cryptic', 'hard'].includes(input.difficulty) ? input.difficulty : 'cryptic',
    limits: (input.limits ?? []).slice(0, 8),
    about: String(input.about ?? '').trim().slice(0, 600),
    theme: THEMES[input.theme] ? input.theme : 'valentines',
    vibe: family ? 'friends' : ['friends', 'playful', 'romantic'].includes(input.vibe) ? input.vibe : 'romantic',
    ...(family ? { family } : {}),
    buyer: ['me-for-partner', 'together', 'friends', 'family', 'gift'].includes(input.buyer) ? input.buyer : null,
    ages: (() => {
      const ok = (v) => (AGE_RANGES.includes(v) ? v : null);
      const a = { planner: ok(input.ages?.planner), partner: ok(input.ages?.partner) };
      return a.planner || a.partner ? a : null;
    })(),
    spice: family || input.vibe === 'friends' ? 'sweet' : input.spice === 'sweet' ? 'sweet' : 'flirty',
    dates: dates.map((d) => ({ date: d.date, start: d.start, end: d.end, ...(d.farOk ? { farOk: true } : {}) })).sort((a, b) => a.date.localeCompare(b.date)),
  };
}

export function shortlistVersion(sl) {
  const mapping = sl.dates.map((d) => (d.slots ?? []).map((x) => x.candidates.map((c) => `${c.key}=${c.venueId}`)));
  return createHash('sha1').update(JSON.stringify(mapping)).digest('hex').slice(0, 12);
}

// The subscription is 2 dates a month. They may offer up to 4 days; we plan the best 2. "Best": the day
// could be filled at all, needs no approval, has a real show, isn't rained out, and the two are in
// different weeks.
export const KEEP_DATES = 2;
export const MAX_OFFERED = 4;
const weekOf = (iso) => Math.floor((Date.parse(`${iso}T12:00:00Z`) / 864e5 + 3) / 7); // Monday-start weeks
export function dateScore(d) {
  if (!d.template) return -1;
  let s = 100;
  if (d.needsApproval) s -= 30;
  if (d.farTrip) s -= 5;
  s += 6 * (d.slots ?? []).filter((x) => x.candidates?.some((c) => c.show)).length;
  if (d.weather?.wet) s -= 8;
  if (d.liked) s += 15; // "More of this" shouldn't be the day that gets dropped
  if (d.disliked) s -= 40;
  s += Math.min(10, (d.slots ?? []).reduce((n, x) => n + (x.candidates?.length ?? 0), 0)); // more choice = sturdier plan
  return s;
}
export function pickBest(sl, keep = KEEP_DATES, log = () => {}) {
  const usable = sl.dates.filter((d) => d.template);
  if (usable.length <= keep) {
    // Days offered beyond the plan's size were only options: one that couldn't be filled isn't a broken date.
    const short = new Set(sl.dates.filter((d) => !d.template).slice(0, keep - usable.length).map((d) => d.date));
    const kept = sl.dates.filter((d) => d.template || short.has(d.date));
    return kept.length === sl.dates.length ? sl : { ...sl, dates: kept, spareDates: sl.dates.filter((d) => !kept.includes(d)).map((d) => d.date) };
  }
  const chosen = [];
  const pool = [...usable];
  while (chosen.length < keep && pool.length) {
    const weeks = new Set(chosen.map((d) => weekOf(d.date)));
    pool.sort((a, b) => (dateScore(b) - (weeks.has(weekOf(b.date)) ? 25 : 0)) - (dateScore(a) - (weeks.has(weekOf(a.date)) ? 25 : 0)));
    chosen.push(pool.shift());
  }
  const keepSet = new Set(chosen.map((d) => d.date));
  log(`Kept the best ${keep} of ${sl.dates.length} days: ${[...keepSet].sort().join(', ')}`);
  return { ...sl, dates: sl.dates.filter((d) => keepSet.has(d.date)), spareDates: sl.dates.filter((d) => !keepSet.has(d.date)).map((d) => d.date) };
}

export async function shortlistFor(profile, log = () => {}) {
  // Weather first: wet dates within the forecast window lose their outdoor stops.
  let weather = {};
  try { weather = await forecastFor(profile.home, profile.dates.map((d) => d.date), profile.timezone); } catch (e) { log(`  weather unavailable: ${e.message}`); }
  const withWeather = { ...profile, dates: profile.dates.map((d) => ({ ...d, ...(weather[d.date] ? { weather: weather[d.date], indoorOnly: weather[d.date].wet } : {}) })) };
  const sl = pickBest(await buildShortlist(withWeather, log), profile.keepDates ?? KEEP_DATES, log);
  await addBonusSpots(withWeather, sl, radiusKm(withWeather.travel.minutes, withWeather.travel.mode), log);
  sl.version = shortlistVersion(sl);
  return sl;
}

function parseJson(raw) {
  const s = raw.indexOf('{');
  const e = raw.lastIndexOf('}');
  return JSON.parse(raw.slice(s, e + 1));
}

// complete(system, messages) -> text. Supplied by the caller so the app can choose the provider.
// opener: false when only a date is wanted, so the letter in the reply is thrown away.
export async function draftSeason(profile, shortlist, complete, { attempts = 2, log = () => {}, opener = true } = {}) {
  const system = SYSTEM;
  const messages = [{ role: 'user', content: userMessage(profile, shortlist) }];
  let draft = null;
  let results = [];
  for (let i = 1; i <= attempts; i++) {
    const raw = await complete(system, messages);
    let errors;
    try {
      draft = { shortlistVersion: shortlist.version, ...parseJson(raw) };
      results = validateSeason(profile, shortlist, draft);
      // A day with no places can't be fixed by rewriting, so it isn't a reason to ask again.
      const empty = new Set(shortlist.dates.filter((d) => !d.template && !d.slots).map((d) => d.date));
      errors = results.filter((r) => !empty.has(r.date)).flatMap((r) => r.errors.map((e) => `${r.date}: ${e}`));
    } catch (e) {
      errors = [`reply was not valid JSON: ${e.message}`];
    }
    log(`  draft attempt ${i}: ${errors.length} errors`);
    if (errors.length === 0) break;
    messages.push({ role: 'assistant', content: raw });
    messages.push({ role: 'user', content: `The validator rejected this draft:\n- ${errors.join('\n- ')}\nReturn the full corrected JSON only.` });
  }
  return draft?.dates ? freshAnswers(profile, shortlist, { draft, results }, complete, log, opener) : { draft, results };
}

// An answer they've had before gets a new puzzle, for that date only. A new puzzle is taken only when its date
// still passes its checks. If two tries bring nothing usable the old one stays: a repeat beats a missing date.
async function freshAnswers(profile, shortlist, { draft, results }, complete, log, opener) {
  const had = profile.hadAnswers ?? [];
  const errorsFor = (rs, date) => rs.find((r) => r.date === date)?.errors.length ?? 0;
  for (let i = 1; i <= 2; i++) {
    const again = repeatedAnswers(draft, had).filter((id) => opener || id !== 'opener');
    if (!again.length) break;
    log(`  ${again.length} answer${again.length > 1 ? 's' : ''} used before: asking for new ones`);
    try {
      const { shortlistVersion, ...rest } = draft;
      const { puzzles } = parseJson(await complete(SYSTEM, [
        { role: 'user', content: userMessage(profile, shortlist) },
        { role: 'assistant', content: JSON.stringify(rest) },
        { role: 'user', content: askFresh(again, had, draft) },
      ]));
      for (const p of puzzles ?? []) {
        const next = again.includes(p?.for) && withPuzzle(draft, p);
        if (!next || repeatedAnswers(next, had).includes(p.for)) continue;
        const checked = validateSeason(profile, shortlist, next);
        if (errorsFor(checked, p.for) > errorsFor(results, p.for)) continue;
        draft = next; results = checked;
      }
    } catch (e) { log(`  no new answers: ${e.message}`); }
  }
  return { draft, results };
}

// Providers. AI Gateway first (one key, any model), Anthropic direct as the fallback.
export function completionFromEnv(env = process.env) {
  const model = env.MODEL || 'claude-sonnet-5-6';
  if (env.AI_GATEWAY_API_KEY) {
    return async (system, messages) => {
      const res = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${env.AI_GATEWAY_API_KEY}` },
        body: JSON.stringify({ model: 'anthropic/' + model.replace(/^claude-(\w+)-(\d+)-(\d+)$/, 'claude-$1-$2.$3'), max_tokens: 8000, temperature: 0.8, messages: [{ role: 'system', content: system }, ...messages] }),
      });
      if (!res.ok) throw new Error(`AI Gateway HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
      return (await res.json()).choices[0].message.content;
    };
  }
  if (env.ANTHROPIC_API_KEY) {
    return async (system, messages) => {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model, max_tokens: 8000, temperature: 0.8, system, messages }),
      });
      if (!res.ok) throw new Error(`Anthropic HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
      return (await res.json()).content.filter((b) => b.type === 'text').map((b) => b.text).join('');
    };
  }
  return null;
}

export const spendSoFar = () => ({ dataforseoUsd: costSoFar(), firecrawlCredits: firecrawlCredits() });
