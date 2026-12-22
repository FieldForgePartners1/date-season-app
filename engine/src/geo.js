// Distance and travel-time estimates. These are straight-line estimates with a
// detour factor, not routed drive times. Good enough to filter; flagged in reports.

const DETOUR = 1.35; // road distance vs straight line

export const SPEED_KMH = { car: 40, rideshare: 40, transit: 18, walk: 4.5 };

export function haversineKm(a, b) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function travelMinutes(a, b, mode = 'car') {
  const km = haversineKm(a, b) * DETOUR;
  return Math.round((km / SPEED_KMH[mode]) * 60);
}

// Search radius (straight-line km) that covers a travel limit in minutes.
export function radiusKm(minutes, mode = 'car') {
  return Math.max(1, Math.round(((minutes / 60) * SPEED_KMH[mode]) / DETOUR));
}
