// Date templates: the December playbook turned into recipes.
// The AI fills these; it does not invent date formats freely.
// Category ids are Google Maps category ids as DataForSEO returns them.
//
// mode: which play modes may use it. 'A' = planner (bookings allowed),
//       'B' = both surprised (free, no bookings; spending only optional).
// slot.free: the stop itself costs nothing (allowed as a required stop in mode B).
// slot.optionalSpend: a place where the couple MAY choose to spend (coffee, food).
// slot.spend: what kind of spending the stop involves, matched against profile.spendOn:
//   restaurants | coffee-dessert | movies | museums | shows | activities | shopping

export const TEMPLATES = [
  {
    id: 'golden-hour-dessert',
    name: 'Golden hour and dessert',
    mode: ['A', 'B'],
    interests: ['outdoors', 'food', 'romance'],
    minBudget: 'free',
    slots: [
      { role: 'scenic walk', categories: ['park', 'garden', 'hiking_area'], minutes: 60, free: true },
      { role: 'sweet stop', categories: ['dessert_shop', 'ice_cream_shop', 'bakery'], minutes: 40, optionalSpend: true, spend: 'coffee-dessert' },
    ],
  },
  {
    id: 'clue-walk',
    name: 'Clue walk through town',
    mode: ['A', 'B'],
    interests: ['puzzles', 'outdoors', 'walking'],
    minBudget: 'free',
    slots: [
      { role: 'start point', categories: ['tourist_attraction', 'historical_landmark', 'park'], minutes: 45, free: true },
      { role: 'browse', categories: ['thrift_store', 'book_store', 'art_gallery'], minutes: 45, free: true },
      { role: 'warm-up cafe', categories: ['coffee_shop', 'tea_house'], minutes: 40, optionalSpend: true, spend: 'coffee-dessert' },
    ],
  },
  {
    id: 'food-crawl',
    name: 'Three-stop food crawl',
    mode: ['A', 'B'],
    interests: ['food'],
    minBudget: 'low',
    slots: [
      { role: 'first bite', categories: ['taco_restaurant', 'mexican_restaurant', 'food_truck'], minutes: 45, optionalSpend: true, spend: 'restaurants' },
      { role: 'second bite', categories: ['pizza_restaurant', 'ramen_restaurant', 'sandwich_shop'], minutes: 45, optionalSpend: true, spend: 'restaurants' },
      { role: 'sweet finish', categories: ['dessert_shop', 'ice_cream_shop', 'bakery'], minutes: 30, optionalSpend: true, spend: 'coffee-dessert' },
    ],
  },
  {
    id: 'thrift-dress-up',
    name: 'Thrift-store dress-up challenge, then dinner',
    mode: ['A', 'B'],
    interests: ['shopping', 'games', 'food'],
    minBudget: 'low',
    slots: [
      { role: 'dress-up challenge', categories: ['thrift_store', 'used_clothing_store', 'vintage_clothing_store'], minutes: 60, free: true },
      { role: 'dinner in the outfits', categories: ['american_restaurant', 'italian_restaurant', 'mexican_restaurant'], minutes: 75, optionalSpend: true, spend: 'restaurants' },
    ],
  },
  {
    id: 'game-night-out',
    name: 'Game night out',
    mode: ['A'],
    earliestStart: '16:00',
    interests: ['games', 'active'],
    minBudget: 'mid',
    slots: [
      { role: 'competition', categories: ['bowling_alley', 'amusement_center', 'miniature_golf_course'], minutes: 75, spend: 'activities' },
      { role: 'loser buys dinner', categories: ['american_restaurant', 'pizza_restaurant', 'hamburger_restaurant'], minutes: 60, spend: 'restaurants' },
    ],
  },
  {
    id: 'culture-and-coffee',
    name: 'Culture hour and coffee',
    mode: ['A'],
    interests: ['arts', 'learning'],
    minBudget: 'low',
    slots: [
      { role: 'look and learn', categories: ['museum', 'art_museum', 'art_gallery'], minutes: 75, spend: 'museums' },
      { role: 'talk it over', categories: ['coffee_shop', 'tea_house', 'bakery'], minutes: 40, spend: 'coffee-dessert' },
    ],
  },
  {
    id: 'live-music-dinner',
    name: 'Dinner and live music',
    mode: ['A'],
    earliestStart: '17:00',
    interests: ['live music', 'food', 'nightlife'],
    minBudget: 'mid',
    slots: [
      { role: 'dinner', categories: ['italian_restaurant', 'steak_house', 'seafood_restaurant'], minutes: 75, spend: 'restaurants' },
      { role: 'live music', categories: ['live_music_venue', 'jazz_club', 'concert_hall'], minutes: 90, eventDependent: true, events: ['concert', 'jazz', 'classical'], spend: 'shows' },
    ],
  },
  {
    id: 'market-picnic',
    name: 'Market haul, then a picnic',
    mode: ['A', 'B'],
    interests: ['food', 'outdoors'],
    minBudget: 'low',
    slots: [
      { role: 'gather the picnic', categories: ['farmers_market', 'market', 'gourmet_grocery_store'], minutes: 40, optionalSpend: true, spend: 'restaurants' },
      { role: 'picnic spot', categories: ['park', 'garden', 'botanical_garden'], minutes: 75, free: true },
    ],
  },
  // Whole-day recipes: preferred when the window is 5.5 hours or more (an "All day" date), never squeezed into an evening.
  {
    id: 'whole-day-together',
    name: 'A whole day together',
    mode: ['A', 'B'],
    fullDay: true,
    interests: ['outdoors', 'walking', 'food', 'romance'],
    minBudget: 'free',
    slots: [
      { role: 'slow morning coffee', categories: ['coffee_shop', 'tea_house', 'bakery'], minutes: 35, optionalSpend: true, spend: 'coffee-dessert' },
      { role: 'wander outside', categories: ['park', 'botanical_garden', 'garden', 'hiking_area'], minutes: 75, free: true },
      { role: 'long lunch', categories: ['american_restaurant', 'mexican_restaurant', 'italian_restaurant', 'sandwich_shop', 'diner'], minutes: 60, optionalSpend: true, spend: 'restaurants' },
      { role: 'afternoon browse', categories: ['book_store', 'art_gallery', 'thrift_store', 'tourist_attraction'], minutes: 50, free: true },
      { role: 'sweet finish', categories: ['dessert_shop', 'ice_cream_shop', 'bakery'], minutes: 30, optionalSpend: true, spend: 'coffee-dessert' },
    ],
  },
  {
    id: 'culture-day',
    name: 'Museum morning, long lunch, garden afternoon',
    mode: ['A'],
    fullDay: true,
    interests: ['arts', 'learning', 'walking', 'food'],
    minBudget: 'low',
    slots: [
      { role: 'look and learn', categories: ['museum', 'art_museum', 'art_gallery'], minutes: 90, spend: 'museums' },
      { role: 'long lunch', categories: ['italian_restaurant', 'american_restaurant', 'mexican_restaurant', 'diner'], minutes: 60, optionalSpend: true, spend: 'restaurants' },
      { role: 'garden walk', categories: ['botanical_garden', 'garden', 'park'], minutes: 60, free: true },
      { role: 'coffee and the verdict', categories: ['coffee_shop', 'tea_house', 'bakery'], minutes: 35, optionalSpend: true, spend: 'coffee-dessert' },
    ],
  },
  {
    id: 'day-into-night',
    name: 'Games all afternoon, then dinner and live music',
    mode: ['A'],
    fullDay: true,
    earliestStart: '11:00',
    interests: ['games', 'active', 'food', 'live music'],
    minBudget: 'mid',
    slots: [
      { role: 'competition', categories: ['bowling_alley', 'amusement_center', 'miniature_golf_course'], minutes: 75, spend: 'activities' },
      { role: 'walk it off', categories: ['park', 'garden'], minutes: 45, free: true },
      { role: 'dinner', categories: ['italian_restaurant', 'american_restaurant', 'seafood_restaurant', 'steak_house'], minutes: 75, spend: 'restaurants' },
      { role: 'live music', categories: ['live_music_venue', 'jazz_club', 'concert_hall'], minutes: 90, eventDependent: true, events: ['concert', 'jazz', 'classical'], spend: 'shows' },
    ],
  },
  {
    id: 'day-trip',
    name: 'The one big day out',
    mode: ['A', 'B'],
    dayTripOnly: true, // only on a date the planner marked as the month's far trip
    interests: ['outdoors', 'walking', 'romance'],
    minBudget: 'free',
    slots: [
      { role: 'destination', categories: ['state_park', 'national_park', 'nature_preserve', 'beach', 'national_forest'], minutes: 150, free: true },
      { role: 'lunch on the way home', categories: ['barbecue_restaurant', 'american_restaurant', 'mexican_restaurant', 'seafood_restaurant', 'diner'], minutes: 60, optionalSpend: true, spend: 'restaurants' },
    ],
  },
  {
    id: 'dinner-and-a-show',
    name: 'Dinner, then a real show',
    mode: ['A'],
    earliestStart: '16:00',
    interests: ['arts', 'live music', 'comedy', 'theater', 'romance'],
    minBudget: 'mid',
    slots: [
      { role: 'dinner', categories: ['italian_restaurant', 'american_restaurant', 'seafood_restaurant', 'steak_house', 'french_restaurant'], minutes: 75, spend: 'restaurants' },
      { role: 'the show', categories: ['performing_arts_theater', 'comedy_club', 'concert_hall'], minutes: 120, eventDependent: true, events: ['theater', 'comedy', 'classical', 'dance', 'jazz', 'concert'], spend: 'shows' },
    ],
  },
  {
    id: 'movie-and-dessert',
    name: 'A movie, then dessert and the debate',
    mode: ['A'],
    interests: ['movies', 'food', 'romance'],
    minBudget: 'low',
    earliestStart: '12:00',
    slots: [
      { role: 'movie', categories: ['movie_theater'], minutes: 150, eventDependent: true, spend: 'movies' },
      { role: 'debate over dessert', categories: ['dessert_shop', 'ice_cream_shop', 'bakery', 'diner'], minutes: 40, spend: 'coffee-dessert' },
    ],
  },
];

const BUDGET_RANK = { free: 0, low: 1, mid: 2, high: 3 };

export function templatesFor(profile) {
  return TEMPLATES.filter((t) => {
    if (!t.mode.includes(profile.mode)) return false;
    // Mode B promises a free experience: at least one required stop must cost nothing.
    if (profile.mode === 'B' && !t.slots.some((sl) => sl.free)) return false;
    if (BUDGET_RANK[t.minBudget] > BUDGET_RANK[profile.budget]) return false;
    // Only plan paid stops in the categories the couple said they'll spend on.
    // Optional-spend stops are allowed regardless: they can always skip buying.
    const spendOn = profile.spendOn ?? null;
    if (spendOn && t.slots.some((sl) => sl.spend && !sl.optionalSpend && !spendOn.includes(sl.spend))) return false;
    return true;
  })
    .map((t) => ({ t, score: t.interests.filter((i) => profile.interests.includes(i)).length }))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.t);
}
