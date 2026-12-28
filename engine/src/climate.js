// Is a date's day warm or cold where they live? Themes use it (themes.js `twist`), so nobody gets cocoa in a hot July
// or shaved ice in a freezing January. The forecast decides when there is one. Dates are often planned further
// ahead than that, so otherwise it's an estimate from latitude, coast and time of year. It is rough on purpose:
// anything in between is `mild`, which assumes nothing.

export const WARM_F = 78, COLD_F = 52;

// A usual daily high, in °F.
export function usualHighF({ lat, lng }, isoDate) {
  const day = (Date.parse(`${isoDate}T12:00:00Z`) - Date.parse(`${isoDate.slice(0, 4)}-01-01T12:00:00Z`)) / 864e5 + 1;
  const north = Math.abs(lat);
  // The Pacific coast stays mild all year; Hawaii barely has seasons.
  const pacific = (lng < -121.5 && lat > 32 && lat < 50) || (lng < -116.8 && lat > 32 && lat < 34.6);
  const swing = pacific ? 11 : Math.max(2, Math.min(28, (north - 20) * 1.15));
  const peak = lat < 0 ? 20 : 203; // late July in the north
  return 118 - 1.35 * north + swing * Math.cos((2 * Math.PI * (day - peak)) / 365);
}

export function airFor(home, d) {
  const high = d.weather?.highF ?? (Number.isFinite(home?.lat) && Number.isFinite(home?.lng) ? usualHighF(home, d.date) : null);
  return high == null ? 'mild' : high >= WARM_F ? 'warm' : high <= COLD_F ? 'cold' : 'mild';
}
