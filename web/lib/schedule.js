// The one clue-release schedule. Every time a couple sees, every reminder, every label and Mallow's
// own answers come from here, so they can never disagree. All times are local to the date's town.
//
// Three clues (sequence), hint after hint. The answer box opens with the last one, never before:
//   code    7am, two days before
//   riddle  7am on the day
//   easy    3 hours before the start: now they can answer
// One clue (single): the riddle at 7am on the day, with the answer box.
//
// Dates that start before noon have no room for that on the day, so everything moves to the day before:
// the riddle at 7am, the easy clue (or the one clue) at 7pm.
// The place opens once the clue is solved, from 7am on the day or one hour before the start, whichever is
// earlier. Unsolved, it opens by itself 90 minutes before the start (never before that unlock time).
import { offsetFor } from '@date-season/engine/tz';

export const MORNING_BEFORE = 12 * 60; // minutes after midnight
const AUTO_REVEAL_MIN = 90;
// Every solve is worth the same now that answers wait for the last clue. The first two are for dates solved
// before that rule, which keep what they earned.
export const STAGE_POINTS = { cipher: 20, cryptic: 10, easy: 10 };

export const localAt = (isoDate, hhmm, tz) => {
  const off = tz ? offsetFor(tz, isoDate) : 0;
  const [y, m, d] = isoDate.split('-').map(Number);
  const [h, mi] = hhmm.split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, d, h - off, mi));
};
export const shiftDays = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const mins = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

export const isMorning = (start) => mins(start) < MORNING_BEFORE;

export function scheduleFor(isoDate, start, tz) {
  const s = mins(start);
  const morning = s < MORNING_BEFORE;
  const sevenAm = localAt(isoDate, '07:00', tz);
  const eve = shiftDays(isoDate, -1), hourBefore = localAt(isoDate, hhmm(Math.max(0, s - 60)), tz);
  const place = hourBefore < sevenAm ? hourBefore : sevenAm, startAt = localAt(isoDate, start, tz);
  return {
    morning,
    code: localAt(shiftDays(isoDate, -2), '07:00', tz),
    riddle: morning ? localAt(eve, '07:00', tz) : sevenAm,
    easy: morning ? localAt(eve, '19:00', tz) : localAt(isoDate, hhmm(s - 180), tz),
    clue: morning ? localAt(eve, '19:00', tz) : sevenAm, // the only clue, when there is one
    place,
    auto: new Date(Math.max(place, startAt - AUTO_REVEAL_MIN * 6e4)),
    start: startAt,
  };
}

export { RULES } from './scheduleText.js';
