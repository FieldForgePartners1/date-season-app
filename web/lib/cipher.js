// Clue sequences: hard to easy. Each date can reveal in three stages:
//   cipher  - the answer itself, encoded (timing for all stages: lib/schedule.js). Made here in code from the keyword, so it is
//             always solvable and never leaks the place.
//   cryptic - the written clue.
//   easy    - the plain hint.
// Solving earlier scores more. Solving early never reveals the place early: stops still unlock at the schedule's place time.
import { scheduleFor } from './schedule.js';

export { STAGE_POINTS } from './schedule.js';
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export const KINDS = {
  shift: {
    name: 'Shifted letters',
    make: (w, n) => [...w].map((c) => A[(A.indexOf(c) + n) % 26]).join(''),
    key: (n) => `Every letter has stepped ${n} places forward in the alphabet. Walk each one back ${n}.`,
  },
  mirror: {
    name: 'Mirror alphabet',
    make: (w) => [...w].map((c) => A[25 - A.indexOf(c)]).join(''),
    key: () => 'The alphabet folded in half: A swaps with Z, B with Y, C with X, and so on.',
  },
  numbers: {
    name: 'Backwards numbers',
    make: (w) => [...w].reverse().map((c) => A.indexOf(c) + 1).join(' · '),
    key: () => 'Each number is a letter’s place in the alphabet (A is 1). The word is written backwards.',
  },
};
const ORDER = ['shift', 'mirror', 'numbers'];

// Deterministic per date, so it never changes between page loads.
export function cipherFor(keyword, date) {
  const w = String(keyword ?? '').toUpperCase().replace(/[^A-Z]/g, '');
  const seed = [...date].reduce((s, ch) => s + ch.charCodeAt(0), 0);
  const kind = ORDER[seed % ORDER.length];
  const n = 3 + (seed % 5);
  return { kind, name: KINDS[kind].name, text: KINDS[kind].make(w, n), key: KINDS[kind].key(n) };
}


// Times for the three stages, from the shared schedule.
export function stageTimes(isoDate, start, tz) {
  const t = scheduleFor(isoDate, start, tz);
  return { cipher: t.code, cryptic: t.riddle, easy: t.easy };
}

// The stage showing right now (hint bought early counts as easy).
export function stageNow(times, now = new Date(), hintUsed = false) {
  if (now < times.cipher) return 'sealed';
  if (now < times.cryptic) return 'cipher';
  if (hintUsed || now >= times.easy) return 'easy';
  return 'cryptic';
}
