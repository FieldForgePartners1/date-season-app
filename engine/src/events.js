// Real, dated events (concerts, theatre, comedy, classical, sports) from three sources,
// normalised to one shape, de-duplicated and screened.
//
//   SeatGeek       via Firecrawl's catalogue (api.firecrawl.dev; key injected by the proxy here,
//                  FIRECRAWL_API_KEY in production). Has venue coordinates and a price snapshot.
//   Google Events  via Firecrawl's events search. This is how Eventbrite, Facebook, Bandsintown
//                  and venue-site events arrive: Eventbrite closed its public event search in 2020,
//                  so there is no Eventbrite API to call. City only, so venues are geocoded.
//   Ticketmaster   Discovery API, direct. Needs TICKETMASTER_API_KEY (free) and the host allowed.
//                  Skipped, with a note, until both exist.

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { travelMinutes, haversineKm } from './geo.js';
import { forbiddenReason } from './rules.js';
import { searchListings } from './dfs.js';

const CACHE_DIR = new URL('../cache/events/', import.meta.url);
const FIRECRAWL = 'https://api.firecrawl.dev/v2/scrape';
const TICKETMASTER = 'https://app.ticketmaster.com/discovery/v2/events.json';

// Event-level screen, on top of the venue screen in rules.js.
export const EVENT_FORBIDDEN = /\b(drunk|wine|beer|brew\w*|cocktails?|tequila|whiske?y|bourbon|bar crawl|pub crawl|happy hour|burlesque|strip\w*|21\+|bottomless|boozy|sip and|sip &|singles?|speed dating|mixer|networking|webinar|seminar|expo|job fair)\b/i;

// How long each kind usually runs, when the source doesn't say.
export const KIND_MINUTES = { concert: 150, jazz: 120, classical: 120, theater: 150, comedy: 90, dance: 120, sports: 180, family: 90, other: 120 };

let fcCredits = 0;
export const eventCredits = () => fcCredits;

function cached(name, compute) {
  mkdirSync(CACHE_DIR, { recursive: true });
  const file = new URL(`${name}.json`, CACHE_DIR);
  if (existsSync(file)) return Promise.resolve(JSON.parse(readFileSync(file, 'utf8')));
  return compute().then((v) => { writeFileSync(file, JSON.stringify(v)); return v; });
}
const hash = (x) => createHash('sha1').update(JSON.stringify(x)).digest('hex').slice(0, 16);

async function alexandria(provider, capability, options) {
  return cached(`${provider}-${hash(options)}`, async () => {
    const res = await fetch(FIRECRAWL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.FIRECRAWL_API_KEY ?? 'fc-proxy-injected'}` },
      body: JSON.stringify({ alexandria: { provider, capability, options } }),
    });
    if (!res.ok) throw new Error(`Firecrawl HTTP ${res.status} (${provider})`);
    const r = (await res.json()).data?.alexandria?.[0];
    if (!r || r.error) throw new Error(`Firecrawl ${provider}: ${r?.error?.message ?? 'no result'}`);
    fcCredits += r.creditsCost ?? 0;
    return r.data;
  });
}

// ---------- kind mapping

export function kindOf(text) {
  const t = String(text).toLowerCase();
  if (/jazz/.test(t)) return 'jazz';
  if (/orchestr|symphon|classical|opera|chamber|quartet|candlelight/.test(t)) return 'classical';
  if (/comedy|stand-?up|improv/.test(t)) return 'comedy';
  if (/broadway|theat|musical|play\b|drama/.test(t)) return 'theater';
  if (/ballet|dance/.test(t)) return 'dance';
  if (/basketball|football|baseball|hockey|soccer|mlb|nba|nfl|nhl|mls|sports|rodeo|wrestling/.test(t)) return 'sports';
  if (/family|kids|children/.test(t)) return 'family';
  if (/concert|music|band|tour|festival|live/.test(t)) return 'concert';
  return 'other';
}

// ---------- normalisers (exported for tests)

export function fromSeatGeek(e) {
  const [date, time] = String(e.datetime_local).split('T');
  let minutes = null;
  if (e.enddatetime_utc && e.datetime_utc) minutes = Math.round((Date.parse(e.enddatetime_utc + 'Z') - Date.parse(e.datetime_utc + 'Z')) / 60000);
  const kind = kindOf([e.type, ...(e.taxonomies ?? []).map((t) => t.name)].join(' '));
  return {
    sources: ['seatgeek'],
    id: `sg:${e.id}`,
    title: e.title,
    kind,
    date,
    start: time?.slice(0, 5),
    timeConfirmed: !e.time_tbd && !e.datetime_tbd,
    durationMin: minutes > 0 && minutes < 600 ? minutes : KIND_MINUTES[kind],
    venue: e.venue ? { name: e.venue.name, address: [e.venue.address, e.venue.city, e.venue.state].filter(Boolean).join(', '), lat: e.venue.latitude, lng: e.venue.longitude } : null,
    priceFrom: e.availability?.lowest_price ?? null,
    isFree: false,
    url: e.url,
    status: e.status ?? 'normal',
  };
}

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
// Google Events gives "Feb 14, 6:45 PM" with no year: take it from the date we searched for.
export function parseGoogleStart(s, searchIso) {
  const m = /([A-Za-z]{3})\w*\s+(\d{1,2}),?\s+(\d{1,2}):(\d{2})\s*([AP]M)/i.exec(String(s));
  if (!m) return null;
  const month = MONTHS[m[1].toLowerCase()];
  if (!month) return null;
  const [sy, sm] = searchIso.split('-').map(Number);
  const year = month < sm - 6 ? sy + 1 : sy;
  let h = Number(m[3]) % 12;
  if (m[5].toUpperCase() === 'PM') h += 12;
  const pad = (n) => String(n).padStart(2, '0');
  return { date: `${year}-${pad(month)}-${pad(Number(m[2]))}`, start: `${pad(h)}:${m[4]}` };
}

export function fromGoogle(e, searchIso) {
  const when = parseGoogleStart(e.start_time, searchIso);
  if (!when) return null;
  const kind = kindOf(`${e.category} ${e.title}`);
  const seller = e.seller ?? '';
  return {
    sources: [/eventbrite/.test(seller) ? 'eventbrite' : 'google-events'],
    id: `ge:${hash([e.title, when.date, e.venue])}`,
    title: e.title,
    kind,
    date: when.date,
    start: when.start,
    timeConfirmed: true,
    durationMin: KIND_MINUTES[kind],
    venue: e.venue ? { name: e.venue, address: e.address ?? '', lat: null, lng: null } : null,
    priceFrom: e.extracted_price ?? null,
    isFree: !!e.is_free,
    url: e.link,
    seller,
    status: 'normal',
  };
}

export function fromTicketmaster(e) {
  const v = e._embedded?.venues?.[0];
  const cls = e.classifications?.[0] ?? {};
  const kind = kindOf([cls.segment?.name, cls.genre?.name, cls.subGenre?.name, e.name].join(' '));
  return {
    sources: ['ticketmaster'],
    id: `tm:${e.id}`,
    title: e.name,
    kind,
    date: e.dates?.start?.localDate,
    start: e.dates?.start?.localTime?.slice(0, 5),
    timeConfirmed: !e.dates?.start?.timeTBA && !e.dates?.start?.noSpecificTime,
    durationMin: KIND_MINUTES[kind],
    venue: v ? { name: v.name, address: [v.address?.line1, v.city?.name, v.state?.stateCode].filter(Boolean).join(', '), lat: Number(v.location?.latitude) || null, lng: Number(v.location?.longitude) || null } : null,
    priceFrom: e.priceRanges?.[0]?.min ?? null,
    isFree: false,
    url: e.url,
    status: e.dates?.status?.code ?? 'onsale',
  };
}

// ---------- sources

async function seatgeek({ lat, lng, miles, isoDate }) {
  const next = new Date(Date.parse(isoDate + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10);
  // end_date is compared to the start of that day, so ask for the next day to cover the evening.
  const d = await alexandria('seatgeek-com', 'events/search_events', {
    latitude: lat, longitude: lng, range_miles: miles, start_date: isoDate, end_date: next, per_page: 100, sort: 'datetime_utc.asc',
  });
  return (d.events ?? []).map(fromSeatGeek);
}

async function googleEvents({ areaLabel, isoDate }) {
  // Narrow (single-day) searches come back empty, so search the month and filter by date later.
  const month = new Date(isoDate + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const out = [];
  for (const what of ['concerts and live music', 'theatre, comedy and shows', 'valentines events']) {
    const d = await alexandria('firecrawl-events', 'events/search', { query: `${what} in ${areaLabel} in ${month}` });
    for (const e of d.events ?? []) { const n = fromGoogle(e, isoDate); if (n) out.push(n); }
  }
  return out;
}

async function ticketmaster({ lat, lng, miles, isoDate }) {
  const key = process.env.TICKETMASTER_API_KEY;
  if (!key) return { skipped: 'TICKETMASTER_API_KEY not set' };
  return cached(`ticketmaster-${hash([lat, lng, miles, isoDate])}`, async () => {
    const qs = new URLSearchParams({
      apikey: key, latlong: `${lat},${lng}`, radius: String(miles), unit: 'miles', size: '100', sort: 'date,asc',
      localStartDateTime: `${isoDate}T00:00:00,${isoDate}T23:59:59`,
    });
    const res = await fetch(`${TICKETMASTER}?${qs}`);
    if (!res.ok) throw new Error(`Ticketmaster HTTP ${res.status}`);
    return ((await res.json())._embedded?.events ?? []).map(fromTicketmaster);
  });
}

// Google Events venues come without coordinates: look the venue up in Maps data near home.
async function geocode(venue, home) {
  return cached(`geo-${hash([venue.name, venue.address])}`, async () => {
    // "The Auditorium Theatre - Chicago" -> "Auditorium Theatre"
    const base = venue.name.replace(/\s+[-–|].*$/, '').replace(/^the\s+/i, '');
    const items = await searchListings({ title: base, lat: home.lat, lng: home.lng, radiusKm: 80, limit: 3 });
    const norm = (s) => s.toLowerCase().replace(/^the\s+/, '').replace(/[^a-z0-9]/g, '');
    const hit = items.find((i) => norm(i.name).includes(norm(base).slice(0, 12)) || norm(base).includes(norm(i.name).slice(0, 12)));
    return hit ? { lat: hit.lat, lng: hit.lng, address: hit.address, category: hit.category, categoryIds: hit.categoryIds, mapsName: hit.name } : null;
  });
}

// ---------- merge

const normKey = (s) => String(s ?? '').toLowerCase().replace(/^the\s+/, '').replace(/[^a-z0-9]/g, '').slice(0, 10);
export function dedupe(events) {
  const byKey = new Map();
  for (const e of events) {
    const k = `${e.date}|${e.start}|${normKey(e.venue?.name)}`;
    const prev = byKey.get(k);
    if (!prev) { byKey.set(k, { ...e }); continue; }
    // Same show from two sources: keep coordinates and the lowest price, remember every source.
    prev.sources = [...new Set([...prev.sources, ...e.sources])];
    if (prev.venue && e.venue && prev.venue.lat == null && e.venue.lat != null) prev.venue = e.venue;
    if (e.priceFrom != null && (prev.priceFrom == null || e.priceFrom < prev.priceFrom)) prev.priceFrom = e.priceFrom;
  }
  return [...byKey.values()];
}

export function eventScreen(e) {
  if (EVENT_FORBIDDEN.test(e.title)) return `title "${e.title}" is drinking or adult themed`;
  if (e.venue && forbiddenReason({ name: e.venue.name })) return `venue "${e.venue.name}" is a drinking venue`;
  if (!/normal|onsale|rescheduled/.test(e.status)) return `status ${e.status}`;
  if (!e.timeConfirmed || !e.start) return 'start time not announced';
  return null;
}

// Everything on one day within reach of home, screened, with drive minutes.
export async function eventsForDay(profile, isoDate, travelLimit, log = () => {}) {
  const miles = Math.max(10, Math.round(((travelLimit / 60) * 40) / 1.35 / 1.609 * 1.2));
  const home = profile.home;
  const notes = [];
  const all = [];
  for (const [name, fn] of [['seatgeek', seatgeek], ['ticketmaster', ticketmaster], ['google-events', googleEvents]]) {
    try {
      const r = await fn({ lat: home.lat, lng: home.lng, miles, isoDate, areaLabel: home.label });
      if (r?.skipped) { notes.push(`${name}: skipped (${r.skipped})`); continue; }
      notes.push(`${name}: ${r.length}`);
      all.push(...r);
    } catch (e) {
      notes.push(`${name}: failed (${e.message})`);
    }
  }
  const out = [];
  const rejected = {};
  for (const e of dedupe(all.filter((e) => e.date === isoDate))) {
    const why = eventScreen(e);
    if (why) { rejected[why.split(' ')[0]] = (rejected[why.split(' ')[0]] ?? 0) + 1; continue; }
    // Every venue is checked against Maps data: source coordinates can be wrong
    // (SeatGeek places Conroe's Crighton Theatre 15 miles south, inside The Woodlands).
    e.flags = [];
    let g = null;
    try { g = e.venue ? await geocode(e.venue, home) : null; } catch { /* lookup failed */ }
    // The Maps category catches bars whose names don't say so ("Joe's on Weed St.").
    if (g && forbiddenReason({ name: g.mapsName, category: g.category, categoryIds: g.categoryIds })) {
      rejected.venue = (rejected.venue ?? 0) + 1;
      continue;
    }
    if (g && e.venue.lat != null && haversineKm(g, e.venue) > 3) {
      e.flags.push(`venue location corrected from the ticket site's by ${Math.round(haversineKm(g, e.venue))} km`);
      e.venue = { ...e.venue, ...g };
    } else if (g && e.venue.lat == null) {
      e.venue = { ...e.venue, ...g };
    } else if (!g && e.venue?.lat != null) {
      e.flags.push('venue location from the ticket site only; not confirmed on Maps');
    }
    if (!e.venue || e.venue.lat == null) { rejected.unplaced = (rejected.unplaced ?? 0) + 1; continue; }
    const mins = travelMinutes(home, e.venue, profile.travel.mode);
    if (mins > travelLimit) { rejected['too far'] = (rejected['too far'] ?? 0) + 1; continue; }
    out.push({ ...e, minutesFromHome: mins });
  }
  log(`  events ${isoDate}: ${notes.join(', ')} -> ${out.length} usable; dropped ${JSON.stringify(rejected)}`);
  return out;
}
