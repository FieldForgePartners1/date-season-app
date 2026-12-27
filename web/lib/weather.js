// Weather re-check for the next 7 days. Dates are planned weeks ahead, so the forecast at planning time is
// often missing or wrong. Each time the planner page loads we look again (cached for 3 hours) and flag a date
// when rain, snow, real heat or a freeze lands on a date with an outdoor stop. Fixes go through the normal
// edit checks: swap the outdoor stop for an indoor one that fits, or re-plan the day with the new forecast.
import { forecastFor } from '@date-season/engine/places';
import { store, saveSafely } from './store.js';
import { dressNote } from './dress.js';
import { swapOptions, lockedReason } from './edits.js';

export const AHEAD_DAYS = 7;
const FRESH_MS = 3 * 36e5;

export function issueFor(f) {
  if (!f) return null;
  if (f.wet) return { kind: 'wet', text: f.rainMm >= 10 ? 'Heavy rain or snow forecast' : 'Rain or snow forecast' };
  if (f.highF != null && f.highF >= 95) return { kind: 'hot', text: `Very hot: up to ${f.highF}°F` };
  if (f.lowF != null && f.lowF <= 32) return { kind: 'cold', text: `Freezing: down to ${f.lowF}°F` };
  return null;
}

const daysUntil = (iso, now) => (Date.parse(`${iso}T12:00:00Z`) - now.getTime()) / 864e5;
const soon = (iso, now) => { const a = daysUntil(iso, now); return a >= -0.5 && a <= AHEAD_DAYS + 0.5; };

// What the planner page shows per date: { [date]: { forecast, issue, outdoor: [{ i, name, swapTo }], locked, dismissed } }
export function weatherNotes(season, now = new Date()) {
  const cache = season.weatherCheck?.byDate ?? {};
  const out = {};
  for (const d of season.draft?.dates ?? []) {
    if ((season.removed ?? []).some((r) => r.date === d.date)) continue;
    const ahead = daysUntil(d.date, now);
    const f = cache[d.date];
    if (!f || ahead < -0.5 || ahead > AHEAD_DAYS + 0.5) continue;
    const win = season.shortlist?.dates?.find((x) => x.date === d.date);
    const outdoor = (d.stops ?? []).map((st, i) => {
      const c = win?.slots?.[i]?.candidates?.find((x) => x.key === st.venueId || x.venueId === st.venueId);
      if (!c?.outdoor) return null;
      const indoor = new Set((win.slots[i].candidates ?? []).filter((x) => !x.outdoor).map((x) => x.key));
      const swapTo = swapOptions(season, d.date, i).find((o) => o.fits && indoor.has(o.key)) ?? null;
      return { i, name: c.name, swapTo: swapTo && { key: swapTo.key, name: swapTo.name } };
    }).filter(Boolean);
    const issue = outdoor.length ? issueFor(f) : null;
    out[d.date] = {
      daysAhead: Math.max(0, Math.round(ahead)),
      forecast: { highF: f.highF, lowF: f.lowF, wet: f.wet, rainMm: f.rainMm },
      issue,
      outdoor,
      locked: !!lockedReason(season, d.date, now),
      dismissed: !!issue && season.weatherDismissed?.[d.date] === issue.kind,
    };
  }
  return out;
}

// Refresh the cached forecast when it's stale and a date is within reach. Saves only when it fetched.
export async function refreshWeather(season, { now = new Date(), fetchForecast = forecastFor } = {}) {
  const dates = (season.draft?.dates ?? []).map((d) => d.date).filter((iso) => soon(iso, now));
  if (!dates.length || !season.profile?.home) return false;
  const at = Date.parse(season.weatherCheck?.at ?? 0);
  if (now - at < FRESH_MS && dates.every((iso) => iso in (season.weatherCheck?.byDate ?? {}))) return false;
  try {
    const byDate = await fetchForecast(season.profile.home, dates, season.profile.timezone, { today: now });
    season.weatherCheck = { at: now.toISOString(), byDate: { ...(season.weatherCheck?.byDate ?? {}), ...byDate } };
    // The forecast took a moment, and they may have tapped something meanwhile: save it onto the season as it is now.
    await saveSafely(() => store.get(season.id), (cur) => { cur.weatherCheck = season.weatherCheck; return store.put(cur); });
    return true;
  } catch { return false; } // the forecast is a nice-to-have; never break the page over it
}

export async function dismissWeather(season, date, kind) {
  season.weatherDismissed = { ...(season.weatherDismissed ?? {}), [date]: kind };
  await store.put(season);
  return { ok: true };
}

// What to wear or bring, safe for the surprised partner: never names a place or says what's outdoors.
export function wearNote(f) {
  if (!f) return null;
  const range = f.lowF != null && f.highF != null ? `${f.lowF}–${f.highF}°F` : null;
  if (f.wet) return { kind: 'wet', range, text: 'Rain or snow is forecast. Bring an umbrella and shoes that don’t mind puddles.' };
  if (f.lowF != null && f.lowF <= 32) return { kind: 'cold', range, text: `Freezing, down to ${f.lowF}°F. Wrap up: layers, hats and gloves.` };
  if (f.highF != null && f.highF >= 95) return { kind: 'hot', range, text: `Hot, up to ${f.highF}°F. Bring water, sunscreen and a hat.` };
  if (f.lowF != null && f.lowF <= 45) return { kind: 'chilly', range, text: 'Chilly. Bring a warm jacket.' };
  return { kind: 'fine', range, text: null };
}

// Weather and what the date involves, together. Both only in the week before: early enough to find the right shoes, late
// enough that it isn't another clue. In a preview the planner sees the clothes part at any time.
export function wearFor(season, d, now = new Date(), preview = false) {
  const weather = wearNote(forecastFor7(season, d.date, now));
  const dress = preview || soon(d.date, now) ? dressNote(season, d) : null;
  return weather || dress ? { kind: 'fine', range: null, text: null, ...weather, ...(dress ? { dress } : {}) } : null;
}

// The cached forecast for one date, only if it's within the next 7 days.
export function forecastFor7(season, date, now = new Date()) {
  return soon(date, now) ? season.weatherCheck?.byDate?.[date] ?? null : null;
}
