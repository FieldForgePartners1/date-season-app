// Turn a typed place ("The Woodlands, TX") into coordinates, time zone and area type,
// and fetch the forecast for date nights.
import { alexandria } from './firecrawl.js';

const US_STATES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming', DC: 'District of Columbia' };

// Population decides how strict review counts are (small towns have fewer reviews).
export function areaTypeFor(population) {
  if (!population) return 'suburb';
  if (population < 25000) return 'small-town';
  if (population < 400000) return 'suburb';
  return 'city';
}

export async function geocode(query) {
  const [rawName, rawRegion] = String(query).split(',').map((s) => s.trim());
  const region = rawRegion ? (US_STATES[rawRegion.toUpperCase()] ?? rawRegion) : null;
  const d = await alexandria('open-meteo-com', 'weather/geocode', { name: rawName, count: 10, language: 'en' });
  const results = (d.results ?? []).filter((r) => r.country_code === 'US' || r.country === 'United States');
  const pick = (region && results.find((r) => [r.admin1, r.admin2].some((a) => a?.toLowerCase() === region.toLowerCase()))) ?? results[0];
  if (!pick) return null;
  return {
    label: [pick.name, pick.admin1].filter(Boolean).join(', '),
    lat: pick.latitude,
    lng: pick.longitude,
    timezone: pick.timezone,
    population: pick.population ?? null,
    areaType: areaTypeFor(pick.population),
  };
}

const WET = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86, 95, 96, 99]);
// Only possible for dates within 16 days; later dates get null and are rechecked closer in.
export async function forecastFor(home, isoDates, timezone) {
  const out = {};
  const today = new Date();
  const soon = isoDates.filter((d) => (Date.parse(d) - today) / 864e5 <= 15 && Date.parse(d) >= today - 864e5);
  if (!soon.length) return out;
  const d = await alexandria('open-meteo-com', 'weather/forecast', { latitude: home.lat, longitude: home.lng, forecast_days: 16, timezone: timezone ?? 'auto' }, { cache: false });
  for (const day of d.daily ?? []) {
    const date = day.date ?? day.time;
    if (!soon.includes(date)) continue;
    const code = day.weather_code ?? day.weathercode;
    const mm = day.precipitation_sum_mm ?? day.precipitation_sum ?? 0;
    const f = (c) => (c == null ? null : Math.round(c * 9 / 5 + 32));
    out[date] = {
      highF: f(day.temperature_max_c ?? day.temperature_2m_max),
      lowF: f(day.temperature_min_c ?? day.temperature_2m_min),
      rainMm: mm,
      // Light drizzle (51) alone doesn't cancel a walk; real rain, snow or storms do.
      wet: (WET.has(code) && code !== 51) || mm >= 2,
      code,
    };
  }
  return out;
}
