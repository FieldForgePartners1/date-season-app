// Clue sequences: hard to easy. Each date can reveal in three stages:
//   cipher  - the answer itself, encoded (timing for all stages: lib/schedule.js). Made here in code from the keyword, so it is
//             always solvable and never leaks the place.
//   cryptic - the written clue.
//   easy    - the plain hint.
// Answers are taken only at the last stage. Solving never reveals the place early: stops still unlock at the schedule's place time.
import { scheduleFor } from './schedule.js';
import { MORSE, PAIRS, MIDDLES, FIRSTS, LINES, SNOWED, GUESTS } from './codeWords.js';
import { dayNumber } from './guessoff.js';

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

// The newer set adds Morse code and written puzzles where every line gives one letter. A title may nudge
// ("First things first") but never explains. `pick` chooses a line for letter i, and doesn't repeat one
// until that letter's options run out.
const ORDINAL = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
const lines = (title, w, f) => [title, ...[...w].map(f)].join('\n');
export const PUZZLES = {
  morse: {
    make: (w) => [...w].map((c) => MORSE[c].replace(/\./g, '•').replace(/-/g, '—')).join(' / '),
    how: 'Morse code, with a slash between letters.',
  },
  riddle: {
    make: (w, pick) => `${lines('Who am I?', w, (c, i) => { const [a, b] = pick(PAIRS[c], i); return `My ${ORDINAL[i] ?? 'next'} is in ${a} but not in ${b}.`; })}\nPut me together and you have me.`,
    how: 'Each line gives one letter: the only one in the first word that isn’t in the second.',
  },
  trivia: {
    make: (w, pick) => lines('First things first.', w, (c, i) => `${i + 1}. ${pick(FIRSTS[c], i)[0]}`),
    how: 'Answer each line, then read the first letter of every answer.',
  },
  note: {
    make: (w, pick) => lines('A note from Mallow. Start at the top.', w, (c, i) => pick(LINES[c], i)),
    how: 'Read the first letter of each line, going down (skip the title).',
  },
  middle: {
    make: (w, pick) => lines('Meet me in the middle.', w, (c, i) => pick(MIDDLES[c], i)),
    how: 'Take the middle letter of each word.',
  },
  missing: { // a run of five letters that goes round from Z to A; the gap is never at either end
    make: (w) => lines('Somebody didn’t show up.', w, (c, i) => Array.from({ length: 5 }, (_, k) => A[(A.indexOf(c) - 1 - (i % 3) + k + 26) % 26]).filter((x) => x !== c).join(' ')),
    how: 'Each line is a run of the alphabet with one letter missing. The missing letters spell it.',
  },
};

// One kind per calendar day, in a loop of 11, ciphers and written puzzles mostly taking turns. 11 shares
// nothing with 7, so a weekly date gets a new kind for 11 weeks, and no kind comes back within 10 days.
export const ORDER2 = ['riddle', 'keypad', 'note', 'mirror', 'trivia', 'zigzag', 'middle', 'morse', 'missing', 'shift', 'numbers'];

const plain = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z]/g, '');
function build(kind, w, day) {
  const n = 3 + (day % 5);
  if (KINDS[kind]) return { kind, n, text: KINDS[kind].make(w, n), how: KINDS[kind].how(n) };
  const used = {};
  const pick = (options, i) => {
    const k = (used[w[i]] = (used[w[i]] ?? -1) + 1);
    const ok = options.filter((o) => ![o].flat().some((x) => plain(x).includes(w))); // never a line with the answer written in it
    const from = ok.length ? ok : options;
    return from[(day + k) % from.length];
  };
  return { kind, text: PUZZLES[kind].make(w, pick), how: PUZZLES[kind].how };
}

// Deterministic per date, so it never changes between page loads. Set 2 is the newer kinds.
export function cipherFor(keyword, date, set = 1) {
  const w = plain(keyword);
  if (set === 2) {
    const day = dayNumber(date);
    // Where a kind would show the answer as it is (a very short word can), the next kind takes its place.
    for (let i = 0; i < ORDER2.length; i++) {
      const c = build(ORDER2[(day + i) % ORDER2.length], w, day);
      if (!plain(c.text).includes(w)) return c;
    }
  }
  const seed = [...date].reduce((s, ch) => s + ch.charCodeAt(0), 0);
  const kind = ORDER[seed % ORDER.length];
  const n = 3 + (seed % 5);
  return { kind, n, text: KINDS[kind].make(w, n), how: KINDS[kind].how(n) };
}

// One coded message per plan is the theme's own: a kind no other theme has.
const SNOW = '❄\uFE0E'; // the plain-text snowflake, not the emoji
export const THEME_CODES = {
  valentines: { // walk 1 to 3 letters from the one shown; Z is followed by A
    make: (w, day) => lines('Follow the arrows.', w, (c, i) => {
      const n = 1 + ((day + i) % 3), back = (day + i) % 2 === 1;
      return `${A[(A.indexOf(c) + (back ? n : -n) + 26) % 26]} ${(back ? '←' : '→').repeat(n)}`;
    }),
    how: 'Start at each letter and move one place in the alphabet for every arrow: right is forward, left is back.',
  },
  snow: {
    make: (w, day) => {
      const used = {};
      return lines('Some letters got snowed in.', w, (c) => {
        const from = SNOWED[c].filter((x) => plain(x) !== w), k = (used[c] = (used[c] ?? -1) + 1);
        const word = from[(day + k) % from.length];
        return word.replace(`[${c}]`, SNOW);
      });
    },
    how: 'A snowflake covers one letter in each line. The covered letters spell the answer.',
  },
  leprechaun: { // A is 1, written as which pots are full
    make: (w) => lines('Five pots of gold, worth 16, 8, 4, 2 and 1. Only the full ones count.', w, (c) => [16, 8, 4, 2, 1].map((v) => ((A.indexOf(c) + 1) & v ? '●' : '○')).join(' ')),
    how: 'Add up the full pots in each row (● is full) to get a letter’s place in the alphabet: 1 is A.',
  },
  jester: {
    make: (w, day) => {
      const words = GUESTS.filter((x) => x !== w);
      return lines('Someone who wasn’t invited slipped into every word.', w, (c, i) => {
        const x = words[(day + i) % words.length];
        const spots = Array.from({ length: x.length - 1 }, (_, k) => k + 1).filter((k) => x[k - 1] !== c && x[k] !== c);
        const at = spots[(day + i * 2) % spots.length];
        return x.slice(0, at) + c + x.slice(at);
      });
    },
    how: 'Each word has one letter too many. The extra letters spell the answer.',
  },
};
export function themeCipher(keyword, date, theme) {
  const w = plain(keyword), t = THEME_CODES[theme];
  const text = t && w ? t.make(w, dayNumber(date)) : null;
  // An answer like ARROW would be sitting in the title: that date gets an ordinary code.
  return text && !plain(text).includes(w) ? { kind: theme, text, how: t.how } : cipherFor(keyword, date, 2);
}

// Times for the three stages, from the shared schedule.
export function stageTimes(isoDate, start, tz) {
  const t = scheduleFor(isoDate, start, tz);
  return { cipher: t.code, cryptic: t.riddle, easy: t.easy };
}

// The stage showing right now.
export function stageNow(times, now = new Date()) {
  if (now < times.cipher) return 'sealed';
  if (now < times.cryptic) return 'cipher';
  if (now >= times.easy) return 'easy';
  return 'cryptic';
}
