// Homepage clicks, counted without cookies or anything about the person. Each step is a flag named after a random
// visit id (one per browser tab), so the team page can count visits and see which route led to a plan.
// The day is part of the id, so old visits drop out of the count without reading each one.
import { store } from './store.js';

// Routes off the homepage, in page order. Used as data-track="..." on the links.
export const ROUTES = {
  top: 'Header: Plan a date (until Dec 27, 2026)', hero: 'Hero: Plan a date', 'hero-spot': 'Hero: pick a spot', sample: 'Sample clue: Plan our date',
  'card-first': 'Card: first date', 'card-surprise': 'Card: surprise someone', 'card-night': 'Card: date night', 'card-friends': 'Card: friends', 'card-family': 'Card: family',
  gift: 'Gift link', how: 'How it works: Plan a date', 'how-page': 'How it works: see every step', legend: 'Legend: read the story', closer: 'Bottom: Plan a date',
};
// planned: finished the signup. spot: made a "Pick a spot for us" link.
export const EVENTS = ['view', ...Object.keys(ROUTES), 'planned', 'spot'];

const VISIT = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const dayOf = (d) => d.toISOString().slice(0, 10).replaceAll('-', '');

export async function recordVisit({ event, visit } = {}, now = new Date(), db = store) {
  if (!EVENTS.includes(event) || typeof visit !== 'string' || !VISIT.test(visit)) return false;
  await db.flag(`home-${event}`, `${dayOf(now)}_${visit}`);
  return true;
}

// Visits in the last `days`, clicks per route, and how many of those visits went on to finish something.
export async function visitStats(days = 30, now = new Date(), db = store) {
  const since = dayOf(new Date(now.getTime() - (days - 1) * 864e5));
  const seen = {};
  await Promise.all(EVENTS.map(async (e) => {
    seen[e] = new Set((await db.flagged(`home-${e}`)).filter((id) => id.slice(0, 8) >= since).map((id) => id.slice(9)));
  }));
  const done = new Set([...seen.planned, ...seen.spot]);
  const finished = (ids) => [...ids].filter((id) => done.has(id)).length;
  const clicked = new Set(Object.keys(ROUTES).flatMap((r) => [...seen[r]]));
  return {
    days, views: seen.view.size, clicked: clicked.size, finished: finished(seen.view),
    routes: Object.entries(ROUTES).map(([id, label]) => ({ id, label, clicks: seen[id].size, finished: finished(seen[id]) })),
  };
}
