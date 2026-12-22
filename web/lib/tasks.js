// The planner's to-do list for one date, split into two plain lists:
//   reserve: things that need a booking or a purchase ahead (a table, tickets, a class), each with a
//            plain action label and, where it names a stop, the stop's arrive time next to the
//            reservation time so the two can never silently disagree;
//   prep:    things to gather at home (candles, a cloth, pantry staples). Never counted as bookings.
// Pure, no imports: the planner page and the reminders both use it.

const PREP = /\b(candle|cloth|tablecloth|blanket|pantry|staples|bring|pack|gather|grab from home|at home|playlist|print|wrap|flowers? from|pillow|thermos|mugs?)\b/i;
const ACTIONS = [
  [/\btickets?\b/i, 'Buy tickets'],
  [/\b(table|dinner|lunch|brunch|reservation|reserve)\b/i, 'Reserve a table'],
  [/\b(class|lesson|workshop|session|tour)\b/i, 'Book a spot'],
  [/\b(call|check|confirm)\b/i, 'Check ahead'],
];

const fmt = (h, m) => `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`;
const toMin = (h, m) => h * 60 + m;

// Every time in the text, rewritten to the one format (19:00 -> 7pm, 7:30 PM -> 7:30pm). Returns the
// new text and the minutes of the first time found.
export function normalizeTimes(text) {
  let first = null;
  const out = String(text).replace(/\b(\d{1,2}):(\d{2})\s*([ap])\.?\s*m\.?\b|\b(\d{1,2})\s*([ap])\.?\s*m\.?\b|\b([01]?\d|2[0-3]):([0-5]\d)\b/gi, (all, h1, m1, ap1, h2, ap2, h3, m3) => {
    let h, m;
    if (h1) { h = Number(h1) % 12 + (/p/i.test(ap1) ? 12 : 0); m = Number(m1); }
    else if (h2) { h = Number(h2) % 12 + (/p/i.test(ap2) ? 12 : 0); m = 0; }
    else { h = Number(h3); m = Number(m3); }
    if (first == null) first = toMin(h, m);
    return fmt(h, m);
  });
  return { text: out, minutes: first };
}

// Tasks are written when a date is planned; if the date moves later, any day they name is stale.
// Every task belongs to one date, so a named day (with or without a weekday) is rewritten to it.
const MONTHS = 'January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec';
const NAMED_DAY = new RegExp(`\\b(?:(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day,?\\s+)?(?:${MONTHS})\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?\\b`, 'g');
export function fixDates(text, iso) {
  if (!iso || typeof text !== 'string') return text;
  const day = new Date(`${iso}T12:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  return text.replace(NAMED_DAY, (m) => (/day\b/.test(m) ? day : day.replace(/^\w+, /, '')));
}

export function planTasks({ bookingTasks = [], prepTasks = [], stops = [], date = null } = {}) {
  const reserve = [], prep = prepTasks.map((t) => normalizeTimes(fixDates(t, date)).text);
  for (const raw of bookingTasks) {
    const { text, minutes } = normalizeTimes(fixDates(raw, date));
    if (PREP.test(text) && !/\b(reserve|ticket|book)\b/i.test(text)) { prep.push(text); continue; }
    const label = ACTIONS.find(([re]) => re.test(text))?.[1] ?? 'Book ahead';
    const stop = stops.find((s) => s.name && text.toLowerCase().includes(s.name.toLowerCase().split(/[\s&,-]+/).filter((w) => w.length > 3)[0] ?? '\u0000'));
    let when = null;
    if (stop?.arrive) {
      const [h, m] = stop.arrive.split(':').map(Number);
      const arrive = toMin(h, m);
      when = minutes == null || minutes === arrive
        ? { kind: 'same', text: `${label === 'Buy tickets' ? 'Starts' : 'At'} ${fmt(h, m)}` }
        : { kind: 'differs', text: `${label === 'Buy tickets' ? 'Show at' : 'Reservation at'} ${fmt(Math.floor(minutes / 60), minutes % 60)} · arrive by ${fmt(h, m)}` };
    }
    reserve.push({ label, text, stop: stop?.name ?? null, when });
  }
  return { reserve, prep };
}
