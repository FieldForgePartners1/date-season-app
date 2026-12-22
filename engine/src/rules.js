// Hard rules applied in code, never left to the AI.

// Never planned in v1: drinking-focused venues, firearms, gambling, adult venues.
const FORBIDDEN_CATEGORY = /\b(bar|pub|night ?club|brewery|brewpub|winery|wine bar|distillery|liquor|cocktail|lounge|gun|shooting|firearm|casino|hookah|adult|strip)\b/i;
const FORBIDDEN_IDS = new Set([
  'bar', 'pub', 'night_club', 'brewery', 'brewpub', 'winery', 'wine_bar', 'distillery',
  'liquor_store', 'cocktail_bar', 'lounge', 'gun_shop', 'shooting_range', 'casino',
  'hookah_bar', 'adult_entertainment_club', 'sports_bar',
]);

const FORBIDDEN_NAME = /\b(pub|saloon|tavern|bar|taproom|brewing|cantina|icehouse|ice house|lounge|hooters|winery|wine|brewery|distillery)\b/i;

const FORBIDDEN_TOPIC = /\b(infused|thc|cbd|dispensary|delta[- ]?8|kava|hookah|gummies)\b/i;

// When the couple ticked "Drinks out", these become allowed (a tasting, a drink after a game).
// Clubs, liquor stores, hookah, gambling, firearms and adult venues never are.
const DRINK_IDS = new Set(['bar', 'pub', 'brewery', 'brewpub', 'winery', 'wine_bar', 'distillery', 'cocktail_bar', 'lounge', 'sports_bar']);
const DRINK_WORDS = /\b(bar|pub|brewery|brewpub|winery|wine bar|distillery|cocktail|lounge)\b/i;
const NEVER_CATEGORY = /\b(night ?club|liquor|gun|shooting|firearm|casino|hookah|adult|strip)\b/i;

export function forbiddenReason(venue, { drinks = false } = {}) {
  const t = (venue.topics ?? []).find((x) => FORBIDDEN_TOPIC.test(x));
  if (t) return `known for "${t}"`;
  if (drinks) {
    if (/\bhooters\b/i.test(venue.name ?? '')) return `name "${venue.name}" is not allowed`;
    if (NEVER_CATEGORY.test(venue.category ?? '')) return `primary category "${venue.category}" is not allowed`;
    if (FORBIDDEN_IDS.has(venue.categoryIds?.[0]) && !DRINK_IDS.has(venue.categoryIds[0])) return `primary category id "${venue.categoryIds[0]}" is not allowed`;
    if (FORBIDDEN_CATEGORY.test(venue.category ?? '') && !DRINK_WORDS.test(venue.category ?? '')) return `primary category "${venue.category}" is not allowed`;
    return null;
  }
  if (FORBIDDEN_NAME.test(venue.name ?? '')) return `name "${venue.name}" suggests a drinking venue`;
  if (FORBIDDEN_CATEGORY.test(venue.category ?? '')) return `primary category "${venue.category}" is not allowed`;
  if (FORBIDDEN_IDS.has(venue.categoryIds?.[0])) return `primary category id "${venue.categoryIds[0]}" is not allowed`;
  return null;
}

// Outdoor places where "no hours listed" is acceptable (dawn to dusk assumed, flagged).
export const OUTDOOR_IDS = new Set(['state_park', 'national_park', 'nature_preserve', 'beach', 'national_forest', 'park', 'garden', 'hiking_area', 'botanical_garden', 'historical_landmark', 'tourist_attraction']);

export const MIN_RATING = 4.2;

export function minVotes(profile) {
  return profile.areaType === 'small-town' ? 15 : 40;
}

// Listings not refreshed in this many days get a warning.
export const STALE_DAYS = 120;
// Listings not refreshed in this many days are rejected: likely closed or moved.
export const DEAD_DAYS = 365;

// Places that are only usable in warm months (bandshells, outdoor amphitheaters, pools).
export const SEASONAL_NAME = /\b(music shell|bandshell|band shell|amphitheat(er|re)|pavilion|splash pad|pool|beach)\b/i;
