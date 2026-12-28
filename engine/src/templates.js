import { familyTemplate, recipeBudget } from './family.js';
import { lean, liked } from './taste.js';
import { recipeNudge } from './nudge.js';

// Date templates: the December playbook turned into recipes.
// The AI fills these; it does not invent date formats freely.
// Category ids are Google Maps category ids as DataForSEO returns them.
//
// mode: which play modes may use it. 'A' = planner (bookings allowed),
//       'B' = both surprised (free, no bookings; spending only optional).
// slot.home: the stop is at the couple's own place (no search, no address shown). One home date a month at most.
// t.vibes: only for these relationship vibes (e.g. no candlelit dinner for friends).
// slot.needs: the place's name, or what reviewers mention, must match this.
// slot.free: the stop itself costs nothing (allowed as a required stop in mode B).
// slot.optionalSpend: a place where the couple MAY choose to spend (coffee, food).
// slot.spend: what kind of spending the stop involves, matched against profile.spendOn:
//   restaurants | coffee-dessert | drinks | movies | museums | shows | shopping
//   activities (games & competition) | active (climbing, karts, kayaks) | classes | wellness | attractions (zoo, aquarium)
// t.standby: a filler for evenings when little is open; ranked after everything else (see templatesFor).
// t.themes: only for plans in these themes (themes.js); every other recipe suits any theme.
// t.family: only for family plans (see family.js, which also trims the recipes below when kids come).
// Most pet stores sell food and grooming. "Meet the animals" needs one known for having some.
const HAS_ANIMALS = /\b(petco|petsmart|aquari\w*|fish|reptiles?|exotic\w*|birds?|rabbits?|bunn(y|ies)|hamsters?|guinea pigs?|axolotls?|turtles?|geckos?)\b/i;

export const TEMPLATES = [
  {
    id: 'animals-and-ice-cream',
    name: 'Animals, then ice cream',
    family: true,
    mode: ['A'],
    interests: ['outdoors', 'learning', 'walking'],
    minBudget: 'mid',
    slots: [
      { role: 'meet the animals', categories: ['zoo', 'aquarium'], minutes: 120, spend: 'attractions' },
      { role: 'sweet stop', categories: ['ice_cream_shop', 'dessert_shop', 'bakery'], minutes: 30, optionalSpend: true, spend: 'coffee-dessert' },
    ],
  },
  {
    id: 'play-and-pizza',
    name: 'A game for everyone, then pizza',
    family: true,
    mode: ['A'],
    interests: ['games', 'active', 'food'],
    minBudget: 'low',
    slots: [
      { role: 'everyone plays', categories: ['bowling_alley', 'miniature_golf_course', 'amusement_center', 'video_arcade'], minutes: 75, spend: 'activities' },
      { role: 'pizza or burgers', categories: ['pizza_restaurant', 'hamburger_restaurant', 'american_restaurant'], minutes: 45, optionalSpend: true, spend: 'restaurants' },
    ],
  },
  {
    id: 'museum-and-ice-cream',
    name: 'Museum hunt, then ice cream',
    family: true,
    mode: ['A'],
    interests: ['learning', 'arts', 'puzzles'],
    minBudget: 'low',
    slots: [
      { role: 'museum hunt', categories: ['museum', 'art_museum'], minutes: 75, spend: 'museums' },
      { role: 'sweet stop', categories: ['ice_cream_shop', 'dessert_shop', 'bakery'], minutes: 30, optionalSpend: true, spend: 'coffee-dessert' },
    ],
  },
  {
    id: 'pick-a-story',
    name: 'Pick a story for each other, then a treat',
    family: true,
    mode: ['A', 'B'],
    interests: ['learning', 'shopping', 'puzzles'],
    minBudget: 'free',
    slots: [
      { role: 'story hunt', categories: ['book_store'], minutes: 45, free: true },
      { role: 'sweet stop', categories: ['ice_cream_shop', 'dessert_shop', 'bakery'], minutes: 30, optionalSpend: true, spend: 'coffee-dessert' },
    ],
  },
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
  // Paid experiences. Each needs its spending kind ticked ("We're happy to pay for"), so nobody gets
  // a winery or a spa they didn't sign up for.
  {
    id: 'friendly-rivalry',
    name: 'Friendly rivalry, then the loser buys the drinks',
    mode: ['A'],
    interests: ['games', 'active', 'puzzles'],
    minBudget: 'mid',
    slots: [
      // Axe-throwing venues are listed under amusement centers on Google Maps.
      { role: 'the match', categories: ['golf_driving_range', 'indoor_golf_driving_range', 'amusement_center', 'laser_tag_center', 'pool_hall', 'video_arcade'], minutes: 75, spend: 'activities' },
      { role: 'loser buys', categories: ['cocktail_bar', 'brewery', 'wine_bar', 'sports_bar'], minutes: 50, spend: 'drinks' },
    ],
  },
  {
    id: 'escape-then-dinner',
    name: 'Escape room, then dinner to argue about the clues',
    mode: ['A'],
    interests: ['puzzles', 'games'],
    minBudget: 'mid',
    slots: [
      { role: 'escape room', categories: ['escape_room_center'], minutes: 75, spend: 'activities' },
      { role: 'debrief dinner', categories: ['pizza_restaurant', 'american_restaurant', 'mexican_restaurant', 'ramen_restaurant', 'hamburger_restaurant'], minutes: 60, optionalSpend: true, spend: 'restaurants' },
    ],
  },
  {
    id: 'get-moving',
    name: 'Get your heart rate up, then refuel',
    mode: ['A'],
    interests: ['active', 'outdoors', 'games'],
    minBudget: 'low',
    slots: [
      { role: 'get moving', categories: ['rock_climbing_centre', 'go_kart_track', 'ice_skating_rink', 'roller_skating_rink', 'canoe_and_kayak_rental_service', 'pickleball_court'], minutes: 90, spend: 'active' },
      { role: 'refuel', categories: ['hamburger_restaurant', 'taco_restaurant', 'sandwich_shop', 'pizza_restaurant', 'diner'], minutes: 45, optionalSpend: true, spend: 'restaurants' },
    ],
  },
  {
    id: 'ice-then-sweet',
    name: 'A few laps on the ice, then something sweet',
    mode: ['A'],
    themes: ['snow'],
    interests: ['active', 'games', 'romance'],
    minBudget: 'low',
    slots: [
      { role: 'on the ice', categories: ['ice_skating_rink'], minutes: 75, spend: 'active' },
      { role: 'something sweet', categories: ['ice_cream_shop', 'chocolate_cafe', 'dessert_shop', 'bakery'], minutes: 40, optionalSpend: true, spend: 'coffee-dessert' },
    ],
  },
  {
    id: 'make-something',
    name: 'Make something together, then show it off over dessert',
    mode: ['A'],
    interests: ['arts', 'learning', 'food', 'romance'],
    minBudget: 'mid',
    slots: [
      { role: 'the class', categories: ['pottery_classes', 'cooking_class', 'art_studio', 'dance_school'], minutes: 120, spend: 'classes' },
      { role: 'show it off', categories: ['dessert_shop', 'ice_cream_shop', 'bakery', 'coffee_shop'], minutes: 35, optionalSpend: true, spend: 'coffee-dessert' },
    ],
  },
  {
    id: 'tasting-flight',
    name: 'A tasting flight and something to soak it up',
    mode: ['A'],
    interests: ['food', 'romance'],
    minBudget: 'mid',
    earliestStart: '12:00',
    slots: [
      { role: 'tasting', categories: ['winery', 'brewery', 'distillery', 'wine_bar'], minutes: 75, spend: 'drinks' },
      { role: 'soak it up', categories: ['italian_restaurant', 'american_restaurant', 'barbecue_restaurant', 'pizza_restaurant'], minutes: 60, optionalSpend: true, spend: 'restaurants' },
    ],
  },
  {
    id: 'slow-down',
    name: 'Spa time, then tea and nowhere to be',
    mode: ['A'],
    interests: ['romance'],
    minBudget: 'high',
    slots: [
      { role: 'unwind', categories: ['day_spa', 'massage_spa', 'sauna'], minutes: 90, spend: 'wellness' },
      { role: 'nowhere to be', categories: ['tea_house', 'coffee_shop', 'bakery'], minutes: 40, optionalSpend: true, spend: 'coffee-dessert' },
    ],
  },
  {
    id: 'big-day-attraction',
    name: 'The big attraction, lunch, and a slow walk',
    mode: ['A'],
    fullDay: true,
    interests: ['outdoors', 'learning', 'walking'],
    minBudget: 'mid',
    slots: [
      { role: 'the big attraction', categories: ['zoo', 'aquarium', 'botanical_garden', 'observation_deck', 'boat_tour_agency'], minutes: 150, spend: 'attractions' },
      { role: 'lunch', categories: ['american_restaurant', 'mexican_restaurant', 'italian_restaurant', 'seafood_restaurant', 'diner'], minutes: 60, optionalSpend: true, spend: 'restaurants' },
      { role: 'slow walk', categories: ['park', 'garden', 'botanical_garden'], minutes: 45, free: true },
      { role: 'sweet finish', categories: ['dessert_shop', 'ice_cream_shop', 'bakery'], minutes: 30, optionalSpend: true, spend: 'coffee-dessert' },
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
  // Free, and still possible after dark in winter, when parks are shut to us and galleries and thrift
  // stores have closed. Without these, a free evening plan has nothing but the at-home recipes. There are
  // enough of them, each a different game, that a month of free evenings doesn't repeat itself.
  // standby: ranked after the recipes above, so nobody gets one while something better fits.
  {
    id: 'dream-room-dares',
    name: 'Dream-room dares, then dessert',
    mode: ['A', 'B'],
    standby: true,
    interests: ['shopping', 'games'],
    minBudget: 'free',
    slots: [
      { role: 'dream-room dares, no buying', categories: ['furniture_store', 'home_goods_store'], minutes: 45, free: true },
      { role: 'sweet stop', categories: ['dessert_shop', 'ice_cream_shop', 'bakery'], minutes: 40, optionalSpend: true, spend: 'coffee-dessert' },
    ],
  },
  {
    id: 'pick-for-each-other',
    name: 'Pick a favorite for each other, then dessert',
    mode: ['A', 'B'],
    standby: true,
    interests: ['shopping', 'learning', 'puzzles'],
    minBudget: 'free',
    slots: [
      { role: 'browse and pick for each other, no buying', categories: ['book_store', 'game_store', 'comic_book_store', 'record_store'], minutes: 45, free: true },
      { role: 'sweet stop', categories: ['dessert_shop', 'ice_cream_shop', 'bakery', 'coffee_shop'], minutes: 40, optionalSpend: true, spend: 'coffee-dessert' },
    ],
  },
  {
    id: 'name-the-animals',
    name: 'Meet the animals and name them all, then ice cream',
    mode: ['A', 'B'],
    standby: true,
    interests: ['outdoors', 'games'],
    minBudget: 'free',
    slots: [
      { role: 'meet and name the animals, no buying', categories: ['pet_store', 'tropical_fish_store'], needs: HAS_ANIMALS, minutes: 45, free: true },
      { role: 'ice cream and the naming awards', categories: ['ice_cream_shop', 'dessert_shop', 'bakery'], minutes: 40, optionalSpend: true, spend: 'coffee-dessert' },
    ],
  },
  {
    id: 'library-hunt',
    name: 'Library treasure hunt, then something warm',
    mode: ['A', 'B'],
    standby: true,
    interests: ['learning', 'puzzles', 'arts'],
    minBudget: 'free',
    slots: [
      { role: 'quiet treasure hunt in the stacks', categories: ['public_library'], minutes: 45, free: true },
      { role: 'something warm', categories: ['coffee_shop', 'cafe', 'tea_house', 'bakery'], minutes: 40, optionalSpend: true, spend: 'coffee-dessert' },
    ],
  },
  {
    id: 'style-each-other',
    name: 'Style each other for zero dollars, then a bite',
    mode: ['A', 'B'],
    standby: true,
    interests: ['shopping', 'romance', 'games'],
    minBudget: 'free',
    slots: [
      { role: 'style each other, try on only', categories: ['department_store', 'clothing_store'], minutes: 45, free: true },
      { role: 'a bite and the verdict', categories: ['diner', 'taco_restaurant', 'hamburger_restaurant', 'pizza_restaurant'], minutes: 40, optionalSpend: true, spend: 'restaurants' },
    ],
  },
  {
    id: 'kid-again',
    name: 'Be ten again in the toy aisle, then dessert',
    mode: ['A', 'B'],
    standby: true,
    interests: ['games', 'puzzles', 'arts'],
    minBudget: 'free',
    slots: [
      { role: 'toy-aisle time machine, no buying', categories: ['toy_store', 'hobby_store', 'craft_store', 'variety_store'], minutes: 45, free: true },
      { role: 'sweet stop', categories: ['dessert_shop', 'ice_cream_shop', 'bakery'], minutes: 40, optionalSpend: true, spend: 'coffee-dessert' },
    ],
  },
  {
    id: 'worst-song',
    name: 'Write the world’s worst song, then a bite',
    mode: ['A', 'B'],
    standby: true,
    interests: ['live music', 'arts', 'games'],
    minBudget: 'free',
    slots: [
      { role: 'try the instruments and write a song', categories: ['music_store', 'musical_instrument_store'], minutes: 45, free: true },
      { role: 'encore bite', categories: ['taco_restaurant', 'pizza_restaurant', 'diner', 'hamburger_restaurant'], minutes: 40, optionalSpend: true, spend: 'restaurants' },
    ],
  },
  {
    id: 'cook-for-each-other',
    name: 'Market dash, then cook for each other',
    mode: ['A', 'B'],
    interests: ['food', 'romance', 'cooking', 'games'],
    minBudget: 'free', // you'd buy dinner anyway: the market stop is optional spend
    earliestStart: '14:00',
    atHome: true,
    slots: [
      { role: 'secret ingredient run', categories: ['farmers_market', 'grocery_store', 'supermarket', 'asian_grocery_store', 'butcher_shop'], minutes: 40, optionalSpend: true },
      { role: 'cook-off at home', home: true, minutes: 150, free: true },
    ],
  },
  {
    id: 'candlelit-at-home',
    name: 'Candlelit dinner at home',
    mode: ['A', 'B'],
    vibes: ['romantic', 'playful'],
    interests: ['romance', 'food'],
    minBudget: 'free',
    earliestStart: '16:00',
    atHome: true,
    slots: [
      { role: 'pick up the finishing touch', categories: ['florist', 'bakery', 'dessert_shop'], minutes: 30, optionalSpend: true, spend: 'coffee-dessert' },
      { role: 'candlelit dinner at home', home: true, minutes: 150, free: true },
    ],
  },
];

const BUDGET_RANK = { free: 0, low: 1, mid: 2, high: 3 };

// `air` is warm, mild or cold (climate.js): what suits a theme can depend on it.
export function templatesFor(profile, air = 'mild') {
  return TEMPLATES.map((t) => familyTemplate(t, profile)).filter((t) => {
    if (!t) return false;
    if (!t.mode.includes(profile.mode)) return false;
    if (t.themes && !t.themes.includes(profile.theme)) return false;
    if (t.vibes && profile.vibe && !t.vibes.includes(profile.vibe)) return false;
    // Mode B promises a free experience: at least one required stop must cost nothing.
    if (profile.mode === 'B' && !t.slots.some((sl) => sl.free)) return false;
    if (BUDGET_RANK[t.minBudget] > BUDGET_RANK[recipeBudget(profile)]) return false;
    // Only plan paid stops in the categories the couple said they'll spend on.
    // Optional-spend stops are allowed regardless: they can always skip buying.
    const spendOn = profile.spendOn ?? null;
    if (spendOn && t.slots.some((sl) => sl.spend && !sl.optionalSpend && !spendOn.includes(sl.spend))) return false;
    return true;
  })
    // The recipes written for families go ahead of the general ones on a tie.
    .map((t) => ({ t, score: t.interests.filter((i) => profile.interests.includes(i)).length + (t.family ? 1.5 : 0) - (t.standby && !liked(t, profile) ? 6 : 0) + lean(t, profile, TEMPLATES) + recipeNudge(t, profile.theme, air, liked(t, profile)) }))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.t);
}

export const HOME_TEMPLATES = new Set(TEMPLATES.filter((t) => t.atHome).map((t) => t.id));
