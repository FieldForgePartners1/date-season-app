// How well a place suits sitting and talking on a first meet. Stars can't tell a drive-through from
// a patio, but what reviewers mention and what the listing says about itself can.
const QUICK = /drive.?(thru|through)|kiosk|(mobile|online|app) order|order accuracy|curbside|food truck|by the slice|buffet/i;
const TO_GO = /custom cake|cake design|wedding cake|birthday cake|last minute order|party packs?|wholesale|cake decorat/i;
const COLD_STAND = /snow ?cones?|shaved ice|snow ?balls?|sno ?balls?/i;
const CHAIN = /\b(starbucks|dunkin|dutch bros|7 brew|black rifle|scooter.?s coffee|peet.?s|crumbl|insomnia cookies|tiff.?s treats|nothing bundt|krispy|shipley|baskin|dairy queen|cold stone|marble slab|great american cookies|cinnabon|einstein|panera|corner bakery|mcdonald|little caesars|domino.?s|pizza hut|papa john|papa murphy|marco.?s pizza|cicis|mod pizza|blaze pizza|pollo (regio|loco)|taco bell|chipotle|qdoba|torchy.?s|olive garden|ihop|denny.?s|waffle house|cracker barrel|golden corral|chili.?s|applebee.?s|hteao|smoothie king)/i;

// What makes a place good for a date, in the words the pick can use.
const MOOD = [
  [/waterway|water ?view|lake ?view|river ?view|rooftop|skyline/i, 'the view'],
  [/live (music|jazz|piano)|piano player|saxophon/i, 'the live music'],
  [/\bpatio\b|garden|courtyard/i, 'the patio'],
  [/outdoor seating/i, 'the outdoor seating'],
  [/feels_cozy|cozy|couches|fireplace|intimate/i, 'the cozy feel'],
  [/feels_romantic|romantic/i, 'the romantic feel'],
  [/board games/i, 'the board games'],
  [/atmosphere|ambiance|ambience|\bdecor\b|vibe|historic building/i, 'the atmosphere'],
];
const SEATED = /table_service|accepts_reservations|charcuterie|wine (flights?|list|selection)|people watching/i;

export const isQuick = (v) => CHAIN.test(v.name ?? '') || (v.tags ?? []).some((t) => QUICK.test(t) || COLD_STAND.test(t));

// A drive-through chain is never the answer, even when it's all that's left.
export const neverADate = (v) => fitScore(v) <= -2;

// With no price listed, these are the ones a "typical range" would get badly wrong.
export const looksUpscale = (v) => /upscale|fine dining|steak ?house|tasting menu|filet mignon/i.test([v.name, ...(v.tags ?? [])].join(' | '));

// Points on the same scale as the star score (which runs from about 0.5 to 2.7).
export function fitScore(v, isoDate = '') {
  const tags = v.tags ?? [];
  const has = (re) => tags.some((t) => re.test(t));
  let s = 0;
  if (CHAIN.test(v.name ?? '')) s -= 1.5;
  if (has(QUICK)) s -= 0.9;
  if (has(COLD_STAND)) s -= 0.9;
  if (has(TO_GO)) s -= 0.7;
  s += Math.min(1, 0.35 * MOOD.filter(([re]) => has(re)).length);
  if (has(SEATED)) s += 0.25;
  if (v.categoryIds?.[0] === 'pizza_restaurant') s -= 0.4;
  if (v.categoryIds?.[0] === 'ice_cream_shop' && ['11', '12', '01', '02', '03'].includes(isoDate.slice(5, 7))) s -= 0.6;
  return s;
}

// Up to two things reviewers bring up, only from review topics (never from the owner's own claims).
export function moodWords(v) {
  const topics = (v.tags ?? []).filter((t) => !t.includes('_'));
  return MOOD.filter(([re]) => topics.some((t) => re.test(t))).map(([, words]) => words).slice(0, 2);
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
