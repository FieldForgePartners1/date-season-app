// DataForSEO Business Listings (Google Maps data) with a disk cache.
// Auth is injected by the environment's proxy; the Basic header here is a dummy.

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const ENDPOINT = 'https://api.dataforseo.com/v3/business_data/business_listings/search/live';
const MAPS = 'https://api.dataforseo.com/v3/serp/google/maps/live/advanced';
import { cacheDir } from './cache.js';
const CACHE_DIR = cacheDir('dataforseo');
let spent = 0;

export const costSoFar = () => Math.round(spent * 10000) / 10000;

// `primary` (category ids) matches a place's main category only. Plain `category` also matches side
// categories, sorted by reviews: "bakery" is mostly Walmarts and "coffee_shop" mostly McDonald's.
const categoryName = (id) => { const s = id.replace(/_/g, ' '); return s[0].toUpperCase() + s.slice(1); };

export async function searchListings({ category, primary, minRating, title, ids, lat, lng, radiusKm, limit = 25 }) {
  // By category (venue pools) or by name (geocoding an event venue).
  const body = [{
    ...(category ? { categories: [category] } : {}),
    ...(primary ? { filters: [['category', 'in', primary.map(categoryName)], ...(minRating ? ['and', ['rating.value', '>=', minRating]] : [])] } : {}),
    ...(ids ? { filters: [['place_id', 'in', ids]] } : {}),
    ...(title ? { filters: [['title', 'like', `%${title.replace(/%/g, '')}%`]] } : {}),
    ...(ids ? {} : { location_coordinate: `${lat},${lng},${radiusKm}` }),
    limit,
    order_by: ['rating.votes_count,desc'],
  }];
  category = category ?? (primary ? primary[0] : ids ? 'ids' : 'title');
  return (await call(ENDPOINT, body, category)).map(slim);
}

// Google Maps' own search, the way a person would type it: "cozy coffee shop for a first date".
// Google ranks these by what reviewers say, so it works in any town without a list of our own.
export async function searchMaps({ keyword, lat, lng, radiusKm, depth = 40 }) {
  const zoom = Math.max(10, Math.min(15, Math.round(16.2 - Math.log2(radiusKm))));
  const day = new Date().toISOString().slice(0, 10); // hours and closures change: a cached answer lasts a day
  const items = await call(MAPS, [{ keyword, location_coordinate: `${lat.toFixed(4)},${lng.toFixed(4)},${zoom}z`, language_code: 'en', depth }], 'maps', day);
  return items.filter((i) => i.type === 'maps_search' && i.place_id).map((i, rank) => ({ ...slim({ ...i, work_time: { work_hours: i.work_hours } }), lastUpdated: null, rank }));
}

async function call(endpoint, body, label, salt = '') {
  const key = createHash('sha1').update(salt + JSON.stringify(body)).digest('hex').slice(0, 16);
  mkdirSync(CACHE_DIR, { recursive: true });
  const file = new URL(`${label}-${key}.json`, CACHE_DIR);
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      // Production: DATAFORSEO_LOGIN / DATAFORSEO_PASSWORD. Here the proxy replaces the placeholder.
      Authorization: 'Basic ' + Buffer.from(`${process.env.DATAFORSEO_LOGIN ?? 'proxy'}:${process.env.DATAFORSEO_PASSWORD ?? 'injected'}`).toString('base64'),
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`DataForSEO HTTP ${res.status} for ${label}`);
  const data = await res.json();
  const task = data.tasks?.[0];
  if (task?.status_code === 40102) return []; // "No Search Results": an answer, not a failure
  if (!task || task.status_code !== 20000) {
    throw new Error(`DataForSEO task error for ${label}: ${task?.status_message ?? data.status_message}`);
  }
  spent += task.cost ?? 0;
  const items = task.result?.[0]?.items ?? [];
  writeFileSync(file, JSON.stringify(items));
  return items;
}

// Keep only what the engine needs.
function slim(i) {
  return {
    id: i.place_id || i.cid,
    name: i.title,
    category: i.category,
    categoryIds: i.category_ids ?? [],
    address: i.address,
    lat: i.latitude,
    lng: i.longitude,
    rating: i.rating?.value ?? null,
    votes: i.rating?.votes_count ?? 0,
    priceLevel: i.price_level ?? null,
    timetable: i.work_time?.work_hours?.timetable ?? null,
    lastUpdated: i.last_updated_time ?? null,
    mapsUrl: i.check_url ?? null,
    topics: Object.keys(i.place_topics ?? {}).slice(0, 6),
    description: i.description ?? null,
    // What at least two reviewers mention (most mentioned first), plus what the listing says about its atmosphere and service.
    tags: [...Object.entries(i.place_topics ?? {}).filter(([, n]) => n >= 2).sort((x, y) => y[1] - x[1]).map(([t]) => t), ...['atmosphere', 'service_options', 'dining_options', 'planning', 'highlights'].flatMap((k) => i.attributes?.available_attributes?.[k] ?? [])],
    closed: /closed/.test(i.work_time?.work_hours?.current_status ?? ''),
  };
}
