// The one clue-release schedule. Every time a couple sees, every reminder, every label and Mallow's
// own answers come from here, so they can never disagree. All times are local to the date's town.
//
// Three clues (sequence):
//   code    7am, two days before                      20 pts
//   riddle  7am on the day                            10 pts
//   easy    3 hours before the start                   5 pts
// One clue (single): the riddle at 7am on the day.
//
// Morning dates (starting before noon) would put the easy clue at or before the riddle (a 10am date's
// "3 hours before" is 7am), or the start before the place unlocks. So for them: the riddle arrives at 7pm the evening before, the easy clue one hour
// before the start, and the place unlocks at 7am or one hour before the start, whichever is earlier.
// Solving early banks points but never reveals the place before its unlock time. Unsolved, the place opens
// by itself 90 minutes before the start (never before its unlock time).
import { offsetFor } from '@date-season/engine/tz';

export const MORNING_BEFORE = 12 * 60; // minutes after midnight
const AUTO_REVEAL_MIN = 90;
export const STAGE_POINTS = { cipher: 20, cryptic: 10, easy: 5 };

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
  const easy = localAt(isoDate, hhmm(Math.max(0, s - (morning ? 60 : 180))), tz);
  const place = morning && easy < sevenAm ? easy : sevenAm, startAt = localAt(isoDate, start, tz);
  return {
    morning,
    code: localAt(shiftDays(isoDate, -2), '07:00', tz),
    riddle: morning ? localAt(shiftDays(isoDate, -1), '19:00', tz) : sevenAm,
    easy,
    place,
    auto: new Date(Math.max(place, startAt - AUTO_REVEAL_MIN * 6e4)),
    start: startAt,
  };
}

export { RULES } from './scheduleText.js';
