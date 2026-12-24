// DataForSEO Business Listings (Google Maps data) with a disk cache.
// Auth is injected by the environment's proxy; the Basic header here is a dummy.

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const ENDPOINT = 'https://api.dataforseo.com/v3/business_data/business_listings/search/live';
import { cacheDir } from './cache.js';
const CACHE_DIR = cacheDir('dataforseo');
let spent = 0;

export const costSoFar = () => Math.round(spent * 10000) / 10000;

// `primary` (category ids) matches a place's main category only. Plain `category` also matches side
// categories, sorted by reviews: "bakery" is mostly Walmarts and "coffee_shop" mostly McDonald's.
const categoryName = (id) => { const s = id.replace(/_/g, ' '); return s[0].toUpperCase() + s.slice(1); };

export async function searchListings({ category, primary, minRating, title, lat, lng, radiusKm, limit = 25 }) {
  // By category (venue pools) or by name (geocoding an event venue).
  const body = [{
    ...(category ? { categories: [category] } : {}),
    ...(primary ? { filters: [['category', 'in', primary.map(categoryName)], ...(minRating ? ['and', ['rating.value', '>=', minRating]] : [])] } : {}),
    ...(title ? { filters: [['title', 'like', `%${title.replace(/%/g, '')}%`]] } : {}),
    location_coordinate: `${lat},${lng},${radiusKm}`,
    limit,
    order_by: ['rating.votes_count,desc'],
  }];
  category = category ?? (primary ? primary[0] : 'title');
  const key = createHash('sha1').update(JSON.stringify(body)).digest('hex').slice(0, 16);
  mkdirSync(CACHE_DIR, { recursive: true });
  const file = new URL(`${category}-${key}.json`, CACHE_DIR);
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));

  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      // Production: DATAFORSEO_LOGIN / DATAFORSEO_PASSWORD. Here the proxy replaces the placeholder.
      Authorization: 'Basic ' + Buffer.from(`${process.env.DATAFORSEO_LOGIN ?? 'proxy'}:${process.env.DATAFORSEO_PASSWORD ?? 'injected'}`).toString('base64'),
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`DataForSEO HTTP ${res.status} for ${category}`);
  const data = await res.json();
  const task = data.tasks?.[0];
  if (!task || task.status_code !== 20000) {
    throw new Error(`DataForSEO task error for ${category}: ${task?.status_message ?? data.status_message}`);
  }
  spent += task.cost ?? 0;
  const items = (task.result?.[0]?.items ?? []).map(slim);
  writeFileSync(file, JSON.stringify(items, null, 1));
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
    // Everything reviewers mention, plus what the listing says about its atmosphere and service.
    tags: [...Object.keys(i.place_topics ?? {}), ...['atmosphere', 'service_options', 'dining_options', 'planning', 'highlights'].flatMap((k) => i.attributes?.available_attributes?.[k] ?? [])],
    closed: /closed/.test(i.work_time?.work_hours?.current_status ?? ''),
  };
}
