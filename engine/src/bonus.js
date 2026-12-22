// Bonus spots: quick photo stops near a date's route that she'd never normally notice — a mural, a
// sculpture, a famous bench, a fountain, a viewpoint. Each becomes a photo challenge worth extra points.
// Two sources:
//   1. Found: public art and landmarks near the date's candidate venues (murals have no map category,
//      so they're searched by name too).
//   2. The planner's own: places they name at signup ("the You Are Loved bench"), looked up by name
//      near home and given to the date whose route passes closest.
import { searchListings } from './dfs.js';
import { haversineKm } from './geo.js';
import { forbiddenReason } from './rules.js';

// Only places whose MAIN category is one of these (a business listing "memorial" as a side category,
// like a funeral home, is not a photo stop). 'memorial' itself is left out for the same reason.
export const BONUS_CATEGORIES = ['sculpture', 'monument', 'cultural_landmark', 'historical_landmark', 'scenic_spot', 'vista_point', 'fountain', 'plaza'];
export const BONUS_TITLES = ['mural', 'art bench', 'public art'];
const FUN_NAME = /mural|art|sculpt|statue|bench|love|heart|wings|wall|fountain|giant|selfie|photo|view|overlook|bridge|garden|gazebo/i;
const NEAR_KM = 1.2;       // a short detour on foot or a minute's drive
const OWN_NEAR_KM = 8;     // the planner's own spots are worth a longer detour
export const PER_DATE = 2;
// What kind of spot this is, from its name first ("... - Art Bench", "... mural") then its category.
export const kindOf = (v) => {
  const n = (v.name ?? '').toLowerCase();
  for (const k of ['bench', 'mural', 'bike rack', 'fountain', 'statue', 'sculpture', 'bridge', 'garden']) if (n.includes(k)) return k;
  return v.category ?? 'spot';
};

const score = (v) => (v.rating ?? 4.2) * Math.log10((v.votes ?? 0) + 2) + (FUN_NAME.test(v.name) ? 2 : 0);

async function pool(profile, radius, log) {
  const seen = new Set(); const out = [];
  const add = (items, byTitle) => {
    for (const v of items ?? []) {
      if (!v.id || seen.has(v.id) || v.lat == null) continue;
      if (forbiddenReason(v)) continue;
      // By category: the main category must fit. By name ("mural"): any public-looking place, but not a shop selling murals.
      if (!byTitle && !BONUS_CATEGORIES.includes(v.categoryIds?.[0])) continue;
      if (byTitle && !BONUS_CATEGORIES.includes(v.categoryIds?.[0]) && !['tourist_attraction', 'art_gallery', 'park'].includes(v.categoryIds?.[0])) continue;
      if (v.rating != null && v.rating < 4.2) continue;
      if ((v.votes ?? 0) < 1) continue; // public art often has only a handful of reviews
      seen.add(v.id);
      out.push({ id: v.id, name: v.name, category: v.category, address: v.address, lat: v.lat, lng: v.lng, rating: v.rating ?? null, votes: v.votes ?? 0, mapsUrl: v.mapsUrl ?? null, source: 'found' });
    }
  };
  for (const category of BONUS_CATEGORIES) {
    try { add(await searchListings({ category, lat: profile.home.lat, lng: profile.home.lng, radiusKm: radius }), false); }
    catch (e) { log(`  ! bonus ${category}: ${e.message}`); }
  }
  for (const title of BONUS_TITLES) {
    try { add(await searchListings({ title, lat: profile.home.lat, lng: profile.home.lng, radiusKm: radius }), true); }
    catch (e) { log(`  ! bonus "${title}": ${e.message}`); }
  }
  return out;
}

// People type "You Are Loved bench, Northshore Park"; the map calls it "You Are Loved - Art Bench".
// Try the full name, then the part before a comma, then without generic words.
const GENERIC = /\b(the|a|bench|park|statue|mural|sign|in|at|near|by)\b/gi;
export function nameTries(name) {
  const head = name.split(/[,(]| - | – /)[0].trim();
  const core = head.replace(GENERIC, ' ').replace(/\s+/g, ' ').trim();
  return [...new Set([name, head, core].filter((x) => x.length >= 4))];
}

async function ownSpots(profile, radius, log) {
  const out = [];
  for (const s of (profile.bonusSpots ?? []).slice(0, 6)) {
    const name = String(s.name ?? s).trim().slice(0, 80);
    if (!name) continue;
    try {
      let v = null;
      for (const q of nameTries(name)) {
        const hits = await searchListings({ title: q, lat: profile.home.lat, lng: profile.home.lng, radiusKm: radius, limit: 3 });
        v = hits?.find((h) => h.lat != null && !forbiddenReason(h));
        if (v) break;
      }
      if (v) out.push({ id: v.id, name: v.name, category: v.category, address: v.address, lat: v.lat, lng: v.lng, mapsUrl: v.mapsUrl ?? null, source: 'planner', note: String(s.note ?? '').slice(0, 160) || null, asked: name });
      else log(`  bonus spot "${name}" not found on the map`);
    } catch (e) { log(`  ! bonus spot "${name}": ${e.message}`); }
  }
  return out;
}

// Adds `bonus: [{ key, name, ... }]` to each filled shortlist date. Never fails the plan.
export async function addBonusSpots(profile, shortlist, radius, log = () => {}) {
  const filled = shortlist.dates.filter((d) => d.slots?.length);
  if (!filled.length || !profile.home) return shortlist;
  let found = []; let own = [];
  try { [found, own] = await Promise.all([pool(profile, radius, log), ownSpots(profile, radius, log)]); } catch { return shortlist; }
  const venueIds = new Set(filled.flatMap((d) => d.slots.flatMap((s) => s.candidates.map((c) => c.venueId))));
  const used = new Set();
  const dist = (spot, d) => Math.min(...d.slots.flatMap((s) => s.candidates.map((c) => haversineKm(spot, c))));

  // The planner's own spots first: each to the date whose route passes closest.
  for (const spot of own) {
    const best = filled.map((d) => ({ d, km: dist(spot, d) })).sort((a, b) => a.km - b.km)[0];
    if (!best || best.km > OWN_NEAR_KM || used.has(spot.id)) continue;
    (best.d.bonus ??= []).push({ ...spot, km: Math.round(best.km * 10) / 10 });
    used.add(spot.id);
  }
  // Then found spots near each date's route, never a venue already in the plan, never repeated.
  const kinds = new Map();
  for (const d of filled) {
    const near = found
      .filter((s) => !used.has(s.id) && !venueIds.has(s.id))
      .map((s) => ({ s, km: dist(s, d) }))
      .filter((x) => x.km <= NEAR_KM)
      .sort((a, b) => score(b.s) - score(a.s));
    // Variety: a kind already used this month (art bench, mural, fountain...) ranks lower, and one date
    // never gets two of the same kind. Without this a town with an art-bench trail gets eight benches.
    near.sort((x, y) => (score(y.s) - 3 * (kinds.get(kindOf(y.s)) ?? 0)) - (score(x.s) - 3 * (kinds.get(kindOf(x.s)) ?? 0)));
    const here = new Set((d.bonus ?? []).map(kindOf));
    for (const { s, km } of near) {
      if ((d.bonus?.length ?? 0) >= PER_DATE) break;
      if (here.has(kindOf(s))) continue;
      (d.bonus ??= []).push({ ...s, km: Math.round(km * 10) / 10 });
      used.add(s.id); here.add(kindOf(s)); kinds.set(kindOf(s), (kinds.get(kindOf(s)) ?? 0) + 1);
    }
  }
  let n = 0;
  for (const d of filled) for (const b of d.bonus ?? []) b.key = `b${++n}`;
  return shortlist;
}
