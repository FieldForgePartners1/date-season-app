// Opening-hours checks against Google Maps timetables (from DataForSEO).
// A day missing from a timetable that has other days means CLOSED that day.
// A listing with no timetable at all is UNKNOWN: allowed only for outdoor
// categories (parks, trails) and flagged so a human or a recheck confirms it.

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

const toMin = (t) => (t?.hour ?? 0) * 60 + (t?.minute ?? 0);

export function dayName(isoDate) {
  // isoDate: YYYY-MM-DD, interpreted as a calendar date (no time zone shift)
  const [y, m, d] = isoDate.split('-').map(Number);
  return DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

export function parseHHMM(s) {
  const [h, m] = s.split(':').map(Number);
  return h * 60 + m;
}

export function fmt(min) {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
}

// Returns { status: 'open' | 'closed' | 'unknown', reason }
export function coversWindow(timetable, isoDate, startMin, endMin) {
  if (!timetable || Object.keys(timetable).length === 0) {
    return { status: 'unknown', reason: 'no hours listed' };
  }
  const day = dayName(isoDate);
  const spans = timetable[day];
  if (!spans || spans.length === 0) return { status: 'closed', reason: `closed ${day}` };
  for (const s of spans) {
    const open = toMin(s.open);
    let close = toMin(s.close);
    if (close <= open) close += 24 * 60; // closes after midnight, or open 24h (0-0)
    if (open <= startMin && endMin <= close) return { status: 'open', reason: '' };
  }
  const desc = spans.map((s) => `${fmt(toMin(s.open))}-${fmt(toMin(s.close))}`).join(', ');
  return { status: 'closed', reason: `${day} hours ${desc} don't cover ${fmt(startMin)}-${fmt(endMin)}` };
}

// Longest stretch (minutes) the venue is open inside [startMin, endMin] that day.
// null = no hours listed (unknown).
export function openOverlap(timetable, isoDate, startMin, endMin) {
  if (!timetable || Object.keys(timetable).length === 0) return null;
  const spans = timetable[dayName(isoDate)] ?? [];
  let best = 0;
  for (const s of spans) {
    const open = toMin(s.open);
    let close = toMin(s.close);
    if (close <= open) close += 24 * 60;
    best = Math.max(best, Math.min(close, endMin) - Math.max(open, startMin));
  }
  return best;
}

export function hoursSummary(timetable, isoDate) {
  if (!timetable) return 'hours unknown';
  const spans = timetable[dayName(isoDate)];
  if (!spans || spans.length === 0) return 'closed this day';
  return spans.map((s) => `${fmt(toMin(s.open))}-${fmt(toMin(s.close))}`).join(', ');
}
