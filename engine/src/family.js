// Family plans: siblings, parents, kids, grandparents. Always platonic, and shaped by the youngest
// person coming, so "family" changes the plan and not just the label. Pure, so signup can use it too.
//
// profile.family = { youngest: 'adults' | 'teens' | 'kids' | 'little', size }

export const YOUNGEST = {
  adults: { label: 'All adults', latest: null },
  teens: { label: 'Teens, 13 to 17', latest: '22:30' },
  kids: { label: 'Kids, 6 to 12', latest: '21:00' },
  little: { label: 'Little ones, under 6', latest: '19:30' },
};
export const FAMILY_MIN = 2, FAMILY_MAX = 6; // the planner included

export function familyFrom(input, size) {
  if (!input) return null;
  if (!Object.hasOwn(YOUNGEST, input.youngest ?? '')) return null;
  return { youngest: input.youngest, size };
}

export const youngestOf = (profile) => profile?.family?.youngest ?? null;
export const hasMinors = (profile) => ['teens', 'kids', 'little'].includes(youngestOf(profile));
// Under 13: Mallow takes no child's name and makes no link for a child. The adult holds the only link and
// everyone plays on that phone, so a child is never the one giving us anything (see the privacy page).
export const onePhone = (profile) => ['kids', 'little'].includes(youngestOf(profile));
export const latestEnd = (profile) => YOUNGEST[youngestOf(profile)]?.latest ?? null;
export const endsTooLate = (profile, end) => { const l = latestEnd(profile); return !!l && end > l; };

// Never planned with anyone under 18 along, whatever they said they'd pay for.
const NO_MINORS = new Set(['pool_hall', 'comedy_club', 'live_music_venue', 'jazz_club', 'day_spa', 'massage_spa', 'sauna', 'golf_driving_range', 'indoor_golf_driving_range', 'canoe_and_kayak_rental_service',
  'cocktail_bar', 'brewery', 'wine_bar', 'sports_bar', 'winery', 'distillery']);
const NO_LITTLE = new Set(['escape_room_center', 'rock_climbing_centre', 'go_kart_track', 'laser_tag_center', 'movie_theater', 'hiking_area', 'pottery_classes', 'cooking_class', 'art_studio', 'dance_school']);
const TEEN_SHOWS = ['theater', 'classical', 'dance'];
// Kinds of spending that lead nowhere with this family, so signup doesn't offer them.
export const NO_SPEND = { adults: [], teens: ['drinks', 'wellness'], kids: ['drinks', 'wellness', 'shows'], little: ['drinks', 'wellness', 'shows', 'movies', 'classes'] };
// Not caught by category: axe throwing is listed as an amusement center.
export const NOT_FOR_MINORS = /\b(axe|axes|hatchet|rage room|smash room|vape|smoke shop|tattoo|adults? only|18\+|21\+)/i;
const PLAIN_ROLES = { 'loser buys dinner': 'dinner together' };

// A recipe as this family can use it, or null when it can't.
export function familyTemplate(t, profile) {
  if (!profile.family) return t.family ? null : t;
  if (!hasMinors(profile)) return t;
  const who = youngestOf(profile);
  if (who === 'little' && t.slots.length > 4) return null; // too many stops for small legs
  const slots = [];
  for (const s of t.slots) {
    if (s.home) { slots.push(s); continue; }
    if (s.events && who !== 'teens') return null; // shows run long and late
    const categories = s.categories.filter((c) => !NO_MINORS.has(c) && !(who === 'little' && NO_LITTLE.has(c)));
    const events = s.events?.filter((k) => TEEN_SHOWS.includes(k));
    if (!categories.length || (s.events && !events.length)) return null;
    slots.push({ ...s, categories, ...(events ? { events } : {}), role: PLAIN_ROLES[s.role] ?? s.role });
  }
  return { ...t, slots };
}

// A family gives one number for everybody. For four or more it has to stretch, so recipes and tickets
// are picked one level down ($50 to $120 for five people is not a sit-down dinner and a show).
const DOWN = { high: 'mid', mid: 'low', low: 'free', free: 'free' };
export const recipeBudget = (profile) => (profile.family?.size >= 4 ? DOWN[profile.budget] : profile.budget);

// Extra checks on what the clue writer wrote. Returns problems in plain words.
export function familyCopyProblems(profile, copy) {
  if (!hasMinors(profile)) return [];
  const out = [];
  if (/\b(strangers|a stranger)\b/i.test(copy)) out.push('a family plan with kids sends someone to a stranger');
  if (/\b(sexy|seductive|lingerie|strip (poker|tease)|hangover)\b/i.test(copy)) out.push('a family plan with kids uses adult language');
  return out;
}
