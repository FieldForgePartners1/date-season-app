// Other shapes for a date's riddle: a word search whose leftover letters spell the answer, and a
// mini crossword whose shaded column spells it. Built from the answer and the date, so the same date
// always gets the same puzzle. Only sent to the couple once the riddle stage is open.
import { wordCheck } from './puzzleCheck.js';

const norm = (s) => String(s).toUpperCase().replace(/[^A-Z]/g, '');

function rng(seedText) {
  let h = 2166136261;
  for (const c of seedText) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}
const shuffle = (a, r) => { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };

// Harmless date words (never venue names: those would give the place away).
const SEARCH_WORDS = ['KISS', 'HUG', 'WINK', 'DANCE', 'SMILE', 'CANDLE', 'PICNIC', 'SUNSET', 'ROSES', 'COCOA', 'TOAST', 'CHEERS', 'GIGGLE', 'SNUG', 'DATE', 'LOVE', 'STARS', 'MOON', 'TEA', 'PIE', 'JAM', 'SWEET', 'HONEY', 'COZY', 'WALTZ', 'CLUE', 'MAP', 'TRAIL', 'BENCH', 'MUSIC', 'POPCORN', 'BLANKET', 'SKETCH', 'RIDDLE', 'PARK', 'LAKE', 'JOKE', 'CAFE', 'TICKET', 'GAME'];
const DIRS = [[0, 1], [1, 0], [1, 1], [0, -1], [-1, 0], [-1, 1]];

// Family puzzles skip these: a grandparent, a sibling or a six-year-old may be solving.
const NOT_FAMILY = new Set(['KISS', 'DATE', 'LOVE', 'WINE', 'MOUTH']);
const forFamily = (word, family) => !family || !NOT_FAMILY.has(word);

export function wordSearch(answer, seed, family = false) {
  const ans = norm(answer);
  for (let attempt = 0; attempt < 400; attempt++) {
    const r = rng(`${seed}:${ans}:${attempt}`);
    const n = Math.max(6, Math.min(10, Math.ceil(Math.sqrt(ans.length * 4.2))));
    const grid = Array.from({ length: n }, () => Array(n).fill(''));
    let empty = n * n;
    const placed = [];
    for (const w of shuffle(SEARCH_WORDS.filter((x) => forFamily(x, family)), r)) {
      if (empty === ans.length) break;
      if (w.length > n || ans.includes(w) || placed.some((p) => p.word.includes(w) || w.includes(p.word))) continue;
      const tries = shuffle(DIRS.flatMap((d) => Array.from({ length: n * n }, (_, k) => [d, Math.floor(k / n), k % n])), r).slice(0, 120);
      for (const [[dr, dc], r0, c0] of tries) {
        const cells = [...w].map((_, i) => [r0 + dr * i, c0 + dc * i]);
        if (!cells.every(([y, x]) => y >= 0 && x >= 0 && y < n && x < n && (!grid[y][x] || grid[y][x] === w[cells.findIndex((c) => c[0] === y && c[1] === x)]))) continue;
        const fresh = cells.filter(([y, x]) => !grid[y][x]).length;
        if (fresh === 0 || empty - fresh < ans.length) continue;
        cells.forEach(([y, x], i) => { grid[y][x] = w[i]; });
        empty -= fresh; placed.push({ word: w, cells });
        break;
      }
    }
    if (empty !== ans.length || placed.length < 4) continue;
    let k = 0;
    for (const row of grid) for (let x = 0; x < n; x++) if (!row[x]) row[x] = ans[k++];
    return { kind: 'wordsearch', size: n, grid: grid.map((row) => row.join('')), words: placed.map((p) => p.word).sort(), answerLength: ans.length };
  }
  return null;
}

// [word, clue]. Covers every letter, rare ones included.
const XW = [
  ['APPLE', 'Fruit that keeps the doctor away'], ['HEART', 'It skips a beat'], ['PIANO', 'Instrument with 88 keys'], ['OCEAN', 'Very big body of salt water'], ['BREAD', 'A baker’s loaf'],
  ['MOVIE', 'Night at the cinema'], ['OVEN', 'Where the cake bakes'], ['VELVET', 'Soft, plush fabric'], ['VIOLIN', 'Instrument played with a bow'], ['GLOVE', 'Mitten’s cousin with fingers'],
  ['JAZZ', 'Music of Coltrane and Ella'], ['JUICE', 'Squeezed from oranges'], ['JOKE', 'Something to laugh at'], ['JAM', 'Toast topper made of fruit'], ['BANJO', 'Twangy five-string instrument'],
  ['KISS', 'Peck on the cheek'], ['KITE', 'Flies on a string'], ['CAKE', 'Birthday dessert'], ['BAKE', 'Cook in the oven'], ['SNACK', 'Something between meals'],
  ['QUILT', 'Patchwork blanket'], ['QUEEN', 'Chess piece that moves anywhere'], ['QUIZ', 'Trivia night activity'], ['QUIET', 'Library rule'], ['SQUID', 'Sea creature with ink'],
  ['TAXI', 'Yellow cab'], ['WAX', 'What candles are made of'], ['BOX', 'Cardboard container'], ['EXTRA', 'More than needed'], ['RELAX', 'Unwind'],
  ['ZEBRA', 'Striped animal'], ['ZOO', 'Place to see lions'], ['PIZZA', 'Pie with pepperoni'], ['ZIPPER', 'Fastener on a jacket'], ['DOZEN', 'Twelve eggs'],
  ['YACHT', 'Fancy boat'], ['HONEY', 'Bees make it'], ['YOGURT', 'Breakfast cup with fruit on the bottom'], ['STORY', 'Tale told at bedtime'], ['CANDY', 'Sweet treat'],
  ['WINE', 'Red or white, in a glass'], ['WALTZ', 'Ballroom dance in three-four time'], ['SNOW', 'Winter flakes'], ['FLOWER', 'Rose or daisy'], ['WINDOW', 'Glass in the wall'],
  ['FIRE', 'Campfire glow'], ['COFFEE', 'Morning brew'], ['FROG', 'Green hopper'], ['WAFFLE', 'Breakfast with squares'], ['GIFT', 'Wrapped surprise'],
  ['GUITAR', 'Six-string instrument'], ['GARDEN', 'Where flowers grow'], ['DOG', 'Loyal pet'], ['BAGEL', 'Ring of bread'], ['TIGER', 'Big striped cat'],
  ['HOTEL', 'Place to stay away from home'], ['CHERRY', 'Fruit on a sundae'], ['MOUTH', 'Where a kiss lands'], ['LAUGH', 'Response to a joke'], ['SHELL', 'Found on the beach'],
  ['IGLOO', 'Ice house'], ['ISLAND', 'Land in the sea'], ['PICNIC', 'Meal on a blanket'], ['LIME', 'Sour green fruit'], ['SMILE', 'Happy face'],
  ['LEMON', 'Sour yellow fruit'], ['CANDLE', 'Light with a wick'], ['TABLE', 'Where dinner is served'], ['PILLOW', 'Head rest at night'], ['LOVE', 'Strong affection'],
  ['MOON', 'Night light in the sky'], ['MUSIC', 'Songs and melodies'], ['CAMERA', 'Takes photos'], ['MAP', 'Shows the way'], ['DRUM', 'Instrument you hit'],
  ['NIGHT', 'After the sun sets'], ['DINNER', 'Evening meal'], ['PEANUT', 'Nut in a shell'], ['TRAIN', 'Rides on rails'], ['BANANA', 'Yellow fruit you peel'],
  ['ORANGE', 'Citrus and a color'], ['ROBOT', 'Machine that acts like a person'], ['PHOTO', 'Snapshot'], ['CLOUD', 'White puff in the sky'], ['TOAST', 'Raise a glass'],
  ['PARK', 'Green space in town'], ['PEACH', 'Fuzzy fruit'], ['PAPER', 'Write on it'], ['PUPPY', 'Young dog'], ['SPOON', 'Soup utensil'],
  ['RIVER', 'Flows to the sea'], ['ROSE', 'Red flower'], ['DREAM', 'Happens when you sleep'], ['BREEZE', 'Gentle wind'], ['STAR', 'Twinkles at night'],
  ['SUNSET', 'Evening sky show'], ['SALT', 'Pepper’s partner'], ['BEACH', 'Sand by the sea'], ['NEST', 'Bird’s home'], ['SWEET', 'Like sugar'],
  ['TEA', 'Brewed in a pot'], ['TICKET', 'Your way into the show'], ['TOMATO', 'Red salad fruit'], ['PASTA', 'Spaghetti, for one'], ['BUTTER', 'Spread on toast'],
  ['UMBRELLA', 'Keeps rain off'], ['MUFFIN', 'Breakfast cake in a cup'], ['CUP', 'Holds your coffee'], ['SUGAR', 'Sweetener'], ['BUBBLE', 'Soap sphere'],
  ['EAGLE', 'Bird with a bald variety'], ['HELLO', 'Greeting'], ['CHEESE', 'Say it for the camera'], ['FEATHER', 'Light as a ...'], ['SECRET', 'Something kept quiet'],
  ['BAND', 'Group that plays music'], ['BOOK', 'You read it'], ['BICYCLE', 'Two wheels and pedals'], ['RIBBON', 'Tied on a gift'], ['ROBIN', 'Red-breasted bird'],
  ['CHAIR', 'You sit on it'], ['CIRCUS', 'Show with clowns'], ['DANCE', 'Move to the music'], ['OCTOPUS', 'Eight arms'], ['TACO', 'Folded tortilla'],
  ['DAISY', 'White flower with a yellow center'], ['DESSERT', 'Last course'], ['RADIO', 'Play it in the car'], ['SALAD', 'Bowl of greens'], ['CANOE', 'Paddled boat'],
];

function buildCrossword(answer, seed, family = false) {
  const ans = norm(answer);
  if (ans.length < 3 || ans.length > 10) return null;
  const r = rng(`${seed}:${ans}:x`);
  const used = new Set();
  const rows = [];
  for (const ch of ans) {
    const options = shuffle(XW.filter(([w]) => w.includes(ch) && !used.has(w) && w !== ans && forFamily(w, family)), r);
    if (!options.length) return null;
    const [word, clue] = options[0];
    used.add(word);
    const at = shuffle([...word].map((c, i) => (c === ch ? i : -1)).filter((i) => i >= 0), r)[0];
    rows.push({ word, clue, at });
  }
  const col = Math.max(...rows.map((x) => x.at));
  const width = Math.max(...rows.map((x) => col - x.at + x.word.length));
  return { col, width, rows };
}
// The couple gets the shape, the clues and a checksum per word (so a row can say "that's right"
// without the words themselves being sent).
export function miniCrossword(answer, seed, family = false) {
  const b = buildCrossword(answer, seed, family);
  if (!b) return null;
  return { kind: 'crossword', col: b.col, width: b.width, seed: String(seed), answerLength: b.rows.length,
    rows: b.rows.map((x) => ({ start: b.col - x.at, length: x.word.length, clue: x.clue, check: wordCheck(seed, x.word) })) };
}
export const crosswordSolution = (answer, seed, family = false) => buildCrossword(answer, seed, family)?.rows.map((x) => x.word) ?? null;

export const PUZZLE_STYLES = { riddle: 'Riddles', wordsearch: 'Word searches', crossword: 'Mini crosswords', mix: 'A mix' };
// Which shape one date's riddle takes.
export function formatFor(style, index) {
  if (style === 'wordsearch' || style === 'crossword') return style;
  if (style === 'mix') return ['wordsearch', 'riddle', 'crossword'][index % 3];
  return 'riddle';
}
export function puzzleFor(style, index, answer, seed, family = false) {
  const f = formatFor(style, index);
  if (f === 'crossword') return miniCrossword(answer, seed, family) ?? wordSearch(answer, seed, family);
  if (f === 'wordsearch') return wordSearch(answer, seed, family);
  return null;
}
export const _XW = XW;
