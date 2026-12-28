// How a theme leans on what gets planned. Always a preference: it reorders recipes and places that already passed
// every rule (budget, spending, distance, hours, rating), and never adds or removes one. So a small town with
// nothing that suits the theme gets the same date it would have had.
import { THEMES } from './themes.js';

const placesOf = (theme, air) => {
  const p = THEMES[theme]?.places;
  return p ? [p, p[air]].filter(Boolean) : [];
};

// Worth a little more than one shared interest, so what they like still leads. The filler evenings get less, so
// they stay behind every real one. A liked recipe always gets it: "More of this" must not lose to a theme.
export function recipeNudge(t, theme, air, isLiked = false) {
  if (!THEMES[theme]) return 0;
  return isLiked || placesOf(theme, air).some((p) => p.recipes?.includes(t.id)) ? (t.standby && !isLiked ? 0.5 : 1.5) : 0;
}

export const suitsTheme = (v, theme, air) => placesOf(theme, air).some((p) => p.categories?.includes(v.categoryIds?.[0]) || p.words?.test([v.name, ...(v.topics ?? [])].join(' ')));

// Added to a place's score, (rating - 4) x log10(reviews), which runs from about 0.3 to 3. Enough to win between
// two good places, not enough to lift a weak one over a great one.
export const PLACE_NUDGE = 0.5;
