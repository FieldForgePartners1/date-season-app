// Clue sequences: hard to easy. Each date can reveal in three stages:
//   cipher  - 2 days before, 7am: the answer itself, encoded. Made here in code from the keyword, so it is
//             always solvable and never leaks the place.
//   cryptic - 7am on the day: the written clue.
//   easy    - 3 hours before the start (never before 8am): the plain hint.
// Solving earlier scores more. Solving early never reveals the place early: stops still unlock at 7am on the day.
import { opensAt } from './release.js';
import { offsetFor } from '@date-season/engine/tz';

export const STAGE_POINTS = { cipher: 20, cryptic: 10, easy: 5 };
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

const at = (isoDate, hhmm, tz) => {
  const off = tz ? offsetFor(tz, isoDate) : 0;
  const [y, m, d] = isoDate.split('-').map(Number);
  const [h, mi] = hhmm.split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, d, h - off, mi));
};
const minusDays = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };

export function stageTimes(isoDate, start, tz) {
  const s = Number(start.slice(0, 2)) * 60 + Number(start.slice(3));
  const easy = Math.max(8 * 60, s - 180);
  return {
    cipher: opensAt(minusDays(isoDate, 2), tz),
    cryptic: opensAt(isoDate, tz),
    easy: at(isoDate, `${String(Math.floor(easy / 60)).padStart(2, '0')}:${String(easy % 60).padStart(2, '0')}`, tz),
  };
}

// The stage showing right now (hint bought early counts as easy).
export function stageNow(times, now = new Date(), hintUsed = false) {
  if (now < times.cipher) return 'sealed';
  if (now < times.cryptic) return 'cipher';
  if (hintUsed || now >= times.easy) return 'easy';
  return 'cryptic';
}
