// How good a place is for sitting and talking on a first meet, anywhere in the country. Nothing here
// knows a town: it reads what Google's reviewers say, how Google ranks a place for a date, and the
// one-line description on the listing.

// ---------- what kind of place it is ----------
// From the main category Google shows. Order matters: a "Dessert restaurant" is dessert, not dinner.
export function kindOf(category) {
  const c = String(category ?? '').toLowerCase().replace(/_/g, ' ');
  if (/stand|supplier|wholesale|store|market|juice|sports|hookah|fast food|buffet|caterer|cater/.test(c) && !/bubble tea|chocolate|book/.test(c)) return null;
  if (/coffee|caf[eé]|\btea\b|espresso|roaster/.test(c)) return 'coffee';
  if (/dessert|bakery|pastry|patisserie|ice cream|gelato|creperie|chocolate|cookie|donut/.test(c)) return 'sweet';
  if (/\b(bar|lounge|winery|brewery|brewpub|pub|gastropub|distillery)\b/.test(c)) return /grill/.test(c) ? null : 'drinks';
  if (/restaurant|bistro|brasserie|diner|trattoria|steak ?house|pizz|grill|eatery/.test(c)) return 'food';
  return null;
}

// What to ask Google Maps for each kind. Two angles each, so one odd answer can't decide it.
export function dateSearches(kind, { evening, ceiling }) {
  return {
    coffee: ['cozy coffee shop for a first date', evening ? 'coffee shop open late with nice atmosphere' : 'unique coffee shop with great atmosphere'],
    sweet: ['dessert place for a date', evening ? 'dessert cafe open late' : 'bakery cafe with seating and nice atmosphere'],
    food: [ceiling <= 25 ? 'casual affordable restaurant for a date' : ceiling <= 40 ? 'casual date night restaurant' : 'date night restaurant with great atmosphere', 'fun local restaurant with patio and great atmosphere'],
    drinks: ['cocktail or wine bar for a first date', 'cozy speakeasy or wine bar with great atmosphere'],
  }[kind];
}

// ---------- what reviewers and the listing say ----------
const QUICK = /drive.?(thru|through)|kiosk|(mobile|online|app) order|order accuracy|curbside|food truck|by the slice|buffet/i;
const QUICK_LINE = /counter.?serve|fast[- ]?food|fast[- ]casual|drive.?(thru|through)|quick[- ]serve|take-?out (spot|joint|only)|food truck|walk.?up|(our|coffee) stand\b|carry.?out available/i;
const NOT_A_HANGOUT = /\b(express|to go|2go|nutrition|meal prep|smoothies? & )\b/i; // in the name: a counter, not a table
const CHAIN_LINE = /\bchain\b|franchise/i;
const TO_GO = /custom cake|cake design|wedding cake|birthday cake|last minute order|party packs?|cake decorat/i;
const COLD_STAND = /snow ?cones?|shaved ice|snow ?balls?|sno ?balls?/i;
const PUTS_OFF = /noise level|loud music|cigars?\b|smokers|gambling|slot machines|play ?(area|ground|center)|bounce|limited seating|no seating|health code|food poisoning/i;
// Coffee drive-throughs rarely carry a description, so the biggest are named.
const CHAIN = /\b(starbucks|dunkin|dutch bros|7 brew|scooter.?s coffee|caribou|tim hortons|crumbl|insomnia cookies|nothing bundt|krispy|baskin|dairy queen|cold stone|marble slab|panera|mcdonald|little caesars|domino.?s|pizza hut|papa john|taco bell|chipotle|olive garden|ihop|denny.?s|waffle house|cracker barrel|golden corral|chili.?s|applebee.?s)/i;

// What makes a place good for a date, in the words the pick can use.
const MOOD = [
  [/waterway|water ?view|lake ?view|river ?view|ocean ?view|mountain view|rooftop|skyline/i, 'the view'],
  [/live (music|jazz|piano|band)|piano player|saxophon/i, 'the live music'],
  [/\bpatio\b|garden|courtyard/i, 'the patio'],
  [/outdoor seating/i, 'the outdoor seating'],
  [/feels_cozy|cozy|comfy|couches|fireplace|intimate/i, 'the cozy feel'],
  [/feels_romantic|romantic/i, 'the romantic feel'],
  [/board games/i, 'the board games'],
  [/book ?(store|shop|shelves|selection)/i, 'the books'],
  [/\bart(work)?\b|mural/i, 'the art'],
  [/atmosphere|ambiance|ambience|\bdecor\b|vibe|historic (building|charm)/i, 'the atmosphere'],
];
const SEATED = /table_service|accepts_reservations|charcuterie|wine (flights?|list|selection)|people watching/i;

const words = (v) => v.tags ?? [];
export const isQuick = (v) => CHAIN.test(v.name ?? '') || QUICK_LINE.test(v.description ?? '') || words(v).some((t) => !t.includes('_') && (QUICK.test(t) || COLD_STAND.test(t)));

// A drive-through chain is never the answer, even when it's all that's left.
export const neverADate = (v) => CHAIN.test(v.name ?? '') && words(v).some((t) => QUICK.test(t)) || (CHAIN_LINE.test(v.description ?? '') && QUICK_LINE.test(v.description ?? ''));

// With no price listed, these are the ones a "typical range" would get badly wrong.
export const looksUpscale = (v) => /upscale|fine dining|steak ?house|tasting menu|filet mignon|high-end|elegant/i.test([v.name, v.category, v.description, ...words(v)].filter(Boolean).join(' | '));

// Stars, pulled toward average until enough people have voted: 5.0 from 16 reviews isn't better than 4.7 from 900.
const PRIOR_VOTES = 60, PRIOR_STARS = 4.4;
export const starScore = (v) => 2.5 * ((v.rating * v.votes + PRIOR_STARS * PRIOR_VOTES) / (v.votes + PRIOR_VOTES) - 4);

// How high Google puts it when asked for a date spot. 0 when it never came up.
export const dateScore = (v) => (v.rank == null ? 0 : 1.3 * Math.max(0, 1 - v.rank / 40) + (v.hits > 1 ? 0.3 : 0));

export function fitScore(v, isoDate = '') {
  const tags = words(v), line = v.description ?? '';
  const has = (re) => tags.some((t) => re.test(t));
  let s = 0;
  if (CHAIN.test(v.name ?? '')) s -= 1.5;
  else if (CHAIN_LINE.test(line)) s -= 0.8;
  if (QUICK_LINE.test(line) || tags.some((t) => !t.includes('_') && QUICK.test(t))) s -= 0.9;
  else if (has(QUICK)) s -= 0.4;
  if (NOT_A_HANGOUT.test(v.name ?? '')) s -= 0.7;
  if (has(COLD_STAND)) s -= 0.9;
  if (has(TO_GO)) s -= 0.7;
  if (has(PUTS_OFF)) s -= 0.6;
  s += Math.min(1, 0.35 * MOOD.filter(([re]) => has(re) || re.test(line)).length);
  if (has(SEATED)) s += 0.25;
  if (/pizza|hamburger|breakfast|family|chicken|sandwich|donut/i.test(v.category ?? '')) s -= 0.4;
  if (/ice.cream/i.test(v.category ?? '') && ['11', '12', '01', '02', '03'].includes(isoDate.slice(5, 7))) s -= 0.6;
  return s;
}

// Up to two things reviewers bring up, only from review topics (never from the owner's own claims).
export function moodWords(v) {
  const topics = words(v).filter((t) => !t.includes('_'));
  return MOOD.filter(([re]) => topics.some((t) => re.test(t))).map(([, said]) => said).slice(0, 2);
}

// "Crust Pizza Co. - Gosling Pines" is how a listing says it, not how a person does.
export function sayName(v) {
  const full = String(v.name ?? '').trim();
  let s = full.split(/\s+[-–—|•:]\s+|\s*[({[]/)[0].trim();
  const city = String(v.address ?? '').match(/,\s*([^,]+),\s*([A-Z]{2})\b/);
  if (city) for (const tail of [`${city[1]} ${city[2]}`, `${city[1]}, ${city[2]}`]) if (s.toLowerCase().endsWith(` ${tail.toLowerCase()}`)) s = s.slice(0, -tail.length - 1).trim();
  s = s.replace(/,?\s+(LLC|Inc\.?)$/i, '');
  return s.length >= 3 ? s : full;
}
