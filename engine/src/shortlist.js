// Step 1: build each date's candidate pool from real listings, filtered in code.

import { searchListings } from './dfs.js';
import { radiusKm, travelMinutes } from './geo.js';
import { MAX_LEG_MIN } from './validate.js';
import { openOverlap, parseHHMM, hoursSummary } from './hours.js';
import { SEASONAL_NAME, forbiddenReason, OUTDOOR_IDS, MIN_RATING, minVotes, STALE_DAYS, DEAD_DAYS } from './rules.js';
import { templatesFor, HOME_TEMPLATES } from './templates.js';
import { sunsetLocalMinutes } from './sun.js';
import { profileOffset } from './tz.js';
import { eventsForDay } from './events.js';
import { dayName } from './hours.js';
import { hasMinors, recipeBudget, NOT_FOR_MINORS } from './family.js';
import { liked, disliked, lastTime } from './taste.js';
import { airFor } from './climate.js';
import { suitsTheme, PLACE_NUDGE } from './nudge.js';

// Most a couple would pay per ticket, by budget.
const TICKET_CAP = { free: 0, low: 40, mid: 90, high: 300 };

const PER_SLOT = 6;

// Shown to the planner as it is.
export const NO_FIT = 'Nothing good enough is open near you at that time.';

export async function buildShortlist(profile, log = () => {}) {
  // Travel rule: keep dates close. A "far trip" (up to travel.farMinutes) is used only when the
  // planner marked a date farOk, or when nothing close works, and at most travel.farTripsPerMonth
  // times a season. Going over that allowance never happens silently: the date is built but
  // flagged needsApproval so the planner must OK it.
  const near = profile.travel.minutes;
  const far = profile.travel.farMinutes ?? near;
  const farAllowance = profile.travel.farTripsPerMonth ?? 1;
  if (templatesFor(profile).length === 0) throw new Error('No templates fit this profile (mode, budget, spending choices).');

  const dates = [];
  const rejected = {}; // reason -> count, for the report
  const reject = (r) => { rejected[r] = (rejected[r] ?? 0) + 1; };
  // Recipes the plan's other dates already have, when one date is planned again on its own.
  const usedTemplates = new Set(profile.usedTemplates ?? []);
  let farUsed = 0;

  for (const d of profile.dates) {
    const sunset = sunsetLocalMinutes(profile.home.lat, profile.home.lng, d.date, profileOffset(profile, d.date));
    const air = airFor(profile.home, d);
    const templates = templatesFor(profile, air); // the same recipes for every date, in an order that can differ
    let chosen = null;
    let travelLimit = near;
    if (d.farOk && far > near) {
      travelLimit = far;
      chosen = await fillDate(profile, d, sunset, far, templates, usedTemplates, reject, log, near);
    }
    if (!chosen) {
      travelLimit = near;
      chosen = await fillDate(profile, d, sunset, near, templates, usedTemplates, reject, log);
    }
    if (!chosen && far > near) {
      travelLimit = far;
      chosen = await fillDate(profile, d, sunset, far, templates, usedTemplates, reject, log);
    }
    if (!chosen) {
      dates.push({ ...d, template: null, error: NO_FIT });
      continue;
    }
    const farTrip = travelLimit > near && chosen.slots[0].candidates.some((c) => c.minutesFromHome > near);
    if (farTrip) {
      // Keep only the far candidates' honest status: needs approval once the allowance is spent.
      farUsed += 1;
      chosen.farTrip = true;
      chosen.needsApproval = farUsed > farAllowance;
    }
    chosen.travelLimit = travelLimit;
    usedTemplates.add(chosen.template);
    dates.push({ ...d, air, ...chosen });
  }
  // Short keys (v1, v2...) for the prompt: fewer tokens, fewer mistyped IDs.
  const keys = new Map();
  for (const d of dates) for (const sl of d.slots ?? []) for (const c of sl.candidates) {
    if (!keys.has(c.venueId)) keys.set(c.venueId, `v${keys.size + 1}`);
    c.key = keys.get(c.venueId);
    if (c.minutesFromPrev) c.minutesFromPrev = Object.fromEntries(Object.entries(c.minutesFromPrev).map(([id, m]) => [keys.get(id), m]));
  }
  return { profileId: profile.id, nearMinutes: near, farMinutes: far, farTripsAllowed: farAllowance, farTripsUsed: farUsed, dates, rejected };
}

async function fillDate(profile, d, sunset, travelLimit, templates, usedTemplates, reject, log, minFirstStop = 0) {
  const start = parseHHMM(d.start);
  const end = parseHHMM(d.end);
  const radius = radiusKm(travelLimit, profile.travel.mode);
  // Try templates in preference order (unused first); take the first whose every slot has candidates.
  // Day-trip recipes go first on a chosen far date and are never used on ordinary dates.
  // A long window (5.5 hours or more) is a whole-day date: whole-day recipes go first, so it isn't a
  // two-stop evening with hours of nothing. Short windows never get them.
  const wholeDay = end - start >= 330;
  const pool = templates.filter((t) => (minFirstStop ? true : !t.dayTripOnly) && (wholeDay || !t.fullDay));
  pool.sort((a, b) => (minFirstStop ? (b.dayTripOnly ? 1 : 0) - (a.dayTripOnly ? 1 : 0) : 0)
    || (wholeDay ? (b.fullDay ? 1 : 0) - (a.fullDay ? 1 : 0) : 0));
  // One at-home date a month: going out is the point; home is the change of pace. A second, different one
  // comes after every fresh idea for going out, but before doing the same outing again.
  const homeUsed = [...usedTemplates].some((id) => HOME_TEMPLATES.has(id));
  // "Less of this" comes after even a repeat, except on whole days and day trips, where few recipes fit.
  const avoid = (t) => !wholeDay && !minFirstStop && disliked(t, profile);
  const fresh = pool.filter((t) => !usedTemplates.has(t.id) && !avoid(t)), repeat = pool.filter((t) => usedTemplates.has(t.id) && !avoid(t));
  const later = (t) => homeUsed && t.atHome;
  const outFirst = (list) => [...list.filter((t) => !later(t)), ...list.filter(later)];
  // A different kind of date from last time, where there is one. On a whole day or a day trip, the recipes made
  // for it still come before the rest, so a second whole day isn't a two-stop evening with hours of nothing.
  const made = (t) => (minFirstStop ? t.dayTripOnly : wholeDay ? t.fullDay : true);
  const rank = (t) => (made(t) ? 0 : 2) + (lastTime(t, profile) ? 1 : 0);
  const order = [...outFirst(fresh).sort((a, b) => rank(a) - rank(b)), ...outFirst(repeat), ...outFirst(pool.filter(avoid))];
  for (const t of order) {
    const totalMinutes = t.slots.reduce((s, x) => s + x.minutes, 0);
    if (totalMinutes > end - start) continue;
    if (t.earliestStart && start < parseHHMM(t.earliestStart) && end - parseHHMM(t.earliestStart) < totalMinutes) continue;
    const slots = [];
    let ok = true;
    for (const slot of t.slots) {
      let pool = [];
      if (slot.events) {
        // Real, dated shows first. Earlier slots must fit before the show starts.
        const before = slots.reduce((m, x) => m + x.minutes, 0) + (slots.length ? 15 : 0);
        pool = await eventPool(profile, d.date, start + before, end, slot, travelLimit, reject, log);
      }
      if (pool.length === 0) pool = await slotPool(profile, d.date, start, end, sunset, slot, radius, travelLimit, reject, log, airFor(profile.home, d));
      const prev = slots[slots.length - 1];
      // On a chosen day trip, the first stop must be beyond the everyday radius: a real outing.
      // "Beyond" means meaningfully farther: at least 10 minutes past the everyday limit and
      // at least half the far limit (a 28-minute stop is not a 70-minute day trip).
      if (!prev && minFirstStop) pool = pool.filter((c) => c.minutesFromHome >= Math.max(minFirstStop + 10, travelLimit * 0.5));
      // Rain or snow forecast: no outdoor stops that day.
      if (d.indoorOnly) pool = pool.filter((c) => !c.outdoor);
      if (prev) {
        // Keep only venues reachable within MAX_LEG_MIN of at least one previous-slot venue,
        // and tell the model the drive time from each previous candidate.
        pool = pool
          .map((c) => {
            const legs = {};
            for (const p of prev.candidates) {
              const m = travelMinutes(p, c, profile.travel.mode);
              if (m <= MAX_LEG_MIN) legs[p.venueId] = m;
            }
            return { ...c, minutesFromPrev: legs };
          })
          .filter((c) => Object.keys(c.minutesFromPrev).length > 0);
      }
      pool = pool.slice(0, PER_SLOT);
      if (pool.length === 0) { ok = false; log(`  ${t.id}: no candidates for "${slot.role}" on ${d.date} within ${travelLimit} min`); break; }
      slots.push({ role: slot.role, minutes: slot.minutes, free: !!slot.free, optionalSpend: !!slot.optionalSpend, eventDependent: !!slot.eventDependent, spend: slot.spend ?? null, candidates: pool });
    }
    if (ok) return { template: t.id, templateName: t.name, sunset: fmtHHMM(sunset), slots, ...(liked(t, profile) ? { liked: true } : disliked(t, profile) ? { disliked: true } : {}) };
  }
  return null;
}

async function eventPool(profile, isoDate, earliest, end, slot, travelLimit, reject, log) {
  const events = await eventsForDay(profile, isoDate, travelLimit, log);
  const cap = TICKET_CAP[recipeBudget(profile)] ?? 90;
  const out = [];
  for (const e of events) {
    if (hasMinors(profile) && NOT_FOR_MINORS.test(`${e.title} ${e.venue?.name ?? ''}`)) { reject('not for under 18s'); continue; }
    if (!slot.events.includes(e.kind)) { reject('show type does not fit the slot'); continue; }
    const s0 = parseHHMM(e.start);
    if (s0 < earliest || s0 + e.durationMin > end) { reject('show time outside the date window'); continue; }
    if (e.priceFrom != null && e.priceFrom > cap) { reject('tickets over budget'); continue; }
    const open = s0 - 30;
    const close = s0 + e.durationMin + 15;
    const hm = (m) => ({ hour: Math.floor(m / 60) % 24, minute: m % 60 });
    const flags = [...(e.flags ?? [])];
    if (e.priceFrom == null) flags.push('ticket price unknown');
    out.push({
      venueId: e.id,
      name: e.venue.name,
      category: `${e.kind} show`,
      rating: null, votes: 0,
      address: e.venue.address,
      lat: e.venue.lat, lng: e.venue.lng,
      minutesFromHome: e.minutesFromHome,
      hoursThatDay: `show ${e.start}, about ${e.durationMin} min`,
      outdoor: false,
      // Doors 30 min before, out 15 min after: lets the validator hold stops to the show.
      timetable: { [dayName(isoDate)]: [{ open: hm(open), close: hm(close) }] },
      topics: [],
      event: { title: e.title, start: e.start, durationMin: e.durationMin, priceFrom: e.priceFrom, url: e.url, sources: e.sources },
      mapsUrl: e.url,
      flags,
    });
  }
  // Cheapest first, then earliest: real choices, not the priciest.
  return out.sort((a, b) => (a.event.priceFrom ?? 999) - (b.event.priceFrom ?? 999) || a.event.start.localeCompare(b.event.start));
}

async function slotPool(profile, isoDate, start, end, sunset, slot, radius, travelLimit, reject, log, air = 'mild') {
  // Their own place: always "open", no address (the couple knows it, and it stays private).
  if (slot.home) {
    return [{
      venueId: 'home', name: 'Your place', category: 'Home', rating: null, votes: 0, address: 'Home', lat: profile.home.lat, lng: profile.home.lng,
      minutesFromHome: 0, hoursThatDay: 'any time', outdoor: false, home: true,
      timetable: { [dayName(isoDate)]: [{ open: { hour: 0, minute: 0 }, close: { hour: 23, minute: 59 } }] }, topics: [], mapsUrl: null, flags: [],
    }];
  }
  const seen = new Set();
  const out = [];
  for (const category of slot.categories) {
    let items;
    try {
      items = await searchListings({ category, lat: profile.home.lat, lng: profile.home.lng, radiusKm: radius });
    } catch (e) {
      log(`  ! ${e.message}`);
      continue;
    }
    for (const v of items) {
      if (!v.id || seen.has(v.id) || v.lat == null) continue;
      seen.add(v.id);
      const why = forbiddenReason(v, { drinks: (profile.spendOn ?? []).includes('drinks') });
      if (why) { reject('forbidden category'); continue; }
      if (hasMinors(profile) && NOT_FOR_MINORS.test(`${v.name} ${v.category ?? ''}`)) { reject('not for under 18s'); continue; }
      if (slot.needs && !slot.needs.test([v.name, ...(v.topics ?? [])].join(' '))) { reject('not known for what the stop needs'); continue; }
      const month = Number(isoDate.slice(5, 7));
      if (SEASONAL_NAME.test(v.name) && (month <= 3 || month >= 11)) { reject('warm-season-only venue'); continue; }
      if ((v.rating ?? 0) < MIN_RATING) { reject(`rating under ${MIN_RATING}`); continue; }
      if (v.votes < minVotes(profile)) { reject('too few reviews'); continue; }
      const primaryMatch = slot.categories.includes(v.categoryIds[0]);
      if (!primaryMatch && (slot.free || slot.strict !== false)) { reject('main category does not fit the slot'); continue; }
      const mins = travelMinutes(profile.home, v, profile.travel.mode);
      if (mins > travelLimit) { reject('beyond travel limit'); continue; }
      const overlap = openOverlap(v.timetable, isoDate, start, end);
      const outdoor = OUTDOOR_IDS.has(v.categoryIds[0]);
      if (overlap === null && !outdoor && !slot.eventDependent) { reject('no hours listed (indoor)'); continue; }
      if (overlap !== null && overlap < slot.minutes) { reject('closed or too short in the date window'); continue; }
      if (outdoor && sunset != null && Math.min(end, sunset) - start < slot.minutes) { reject('outdoor, but the window is after dark'); continue; }
      const flags = [];
      if (overlap === null) flags.push(slot.eventDependent ? 'no hours listed; showtime decides' : 'no hours listed; outdoor, dawn-to-dusk assumed');
      if (v.lastUpdated) {
        const ageDays = (Date.now() - Date.parse(v.lastUpdated.replace(' +00:00', 'Z'))) / 864e5;
        if (ageDays > DEAD_DAYS) { reject('listing not refreshed in over a year'); continue; }
        if (ageDays > STALE_DAYS) flags.push(`listing not refreshed in ${Math.round(ageDays)} days`);
      }
      out.push({
        venueId: v.id,
        name: v.name,
        category: v.category,
        rating: v.rating,
        votes: v.votes,
        address: v.address,
        lat: v.lat,
        lng: v.lng,
        minutesFromHome: mins,
        hoursThatDay: hoursSummary(v.timetable, isoDate),
        outdoor,
        timetable: v.timetable,
        topics: v.topics,
        ...(suitsTheme(v, profile.theme, air) ? { suits: true } : {}),
        mapsUrl: v.mapsUrl,
        flags,
      });
    }
  }
  const seenNames = new Set();
  const deduped = [];
  const score0 = (c) => (c.rating - 4.0) * Math.log10(c.votes + 1);
  for (const c of out.sort((a, b) => score0(b) - score0(a))) {
    const n = c.name.toLowerCase().replace(/\s*[-–|(].*$/, '').trim();
    if (seenNames.has(n)) continue;
    seenNames.add(n);
    deduped.push(c);
  }
  out.length = 0; out.push(...deduped);
  const score = (c) => score0(c) + (c.suits ? PLACE_NUDGE : 0);
  // Places they've already been go last: still there if a small town has nothing else.
  const been = new Set(profile.been ?? []);
  for (const c of out) if (been.has(c.venueId)) c.visited = true;
  return out.sort((a, b) => (a.visited ? 1 : 0) - (b.visited ? 1 : 0) || score(b) - score(a));
}

function fmtHHMM(min) {
  if (min == null) return null;
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
}
