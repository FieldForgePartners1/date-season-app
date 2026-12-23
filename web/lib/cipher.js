// Clue sequences: hard to easy. Each date can reveal in three stages:
//   cipher  - the answer itself, encoded (timing for all stages: lib/schedule.js). Made here in code from the keyword, so it is
//             always solvable and never leaks the place.
//   cryptic - the written clue.
//   easy    - the plain hint.
// Solving earlier scores more. Solving early never reveals the place early: stops still unlock at the schedule's place time.
import { scheduleFor } from './schedule.js';

export { STAGE_POINTS } from './schedule.js';
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

// The code shows on its own: no name, no method, no "shifted by n". They work it out, which is the point.
// `how` is for the planner and Mallow only; the couple's view never gets it.
const KEYPAD = ['ABC', 'DEF', 'GHI', 'JKL', 'MNO', 'PQRS', 'TUV', 'WXYZ'];
export const KINDS = {
  shift: {
    make: (w, n) => [...w].map((c) => A[(A.indexOf(c) + n) % 26]).join(''),
    decode: (t, n) => [...t].map((c) => A[(A.indexOf(c) - n + 26) % 26]).join(''),
    how: (n) => `Each letter moved ${n} forward in the alphabet.`,
  },
  mirror: {
    make: (w) => [...w].map((c) => A[25 - A.indexOf(c)]).join(''),
    decode: (t) => [...t].map((c) => A[25 - A.indexOf(c)]).join(''),
    how: () => 'A swaps with Z, B with Y, and so on.',
  },
  numbers: {
    make: (w) => [...w].reverse().map((c) => A.indexOf(c) + 1).join(' · '),
    decode: (t) => t.split(' · ').map((x) => A[Number(x) - 1]).reverse().join(''),
    how: () => 'Letter positions (A is 1), written backwards.',
  },
  keypad: {
    make: (w) => [...w].map((c) => { const k = KEYPAD.findIndex((g) => g.includes(c)); return String(k + 2).repeat(KEYPAD[k].indexOf(c) + 1); }).join(' '),
    decode: (t) => t.split(' ').map((x) => KEYPAD[Number(x[0]) - 2][x.length - 1]).join(''),
    how: () => 'Old phone keypad taps: 2 is A, 22 is B, 7777 is S.',
  },
  zigzag: {
    make: (w) => [...w].filter((_, i) => i % 2 === 0).join('') + [...w].filter((_, i) => i % 2 === 1).join(''),
    decode: (t) => { const h = Math.ceil(t.length / 2); return [...t].map((_, i) => (i % 2 === 0 ? t[i / 2] : t[h + (i - 1) / 2])).join(''); },
    how: () => 'Odd letters first, then even letters.',
  },
};
const ORDER = ['shift', 'keypad', 'mirror', 'zigzag', 'numbers'];

// Deterministic per date, so it never changes between page loads.
export function cipherFor(keyword, date) {
  const w = String(keyword ?? '').toUpperCase().replace(/[^A-Z]/g, '');
  const seed = [...date].reduce((s, ch) => s + ch.charCodeAt(0), 0);
  const kind = ORDER[seed % ORDER.length];
  const n = 3 + (seed % 5);
  return { kind, n, text: KINDS[kind].make(w, n), how: KINDS[kind].how(n) };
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
