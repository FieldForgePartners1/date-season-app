// What the same people told us before, as it affects which recipe a date gets. Pure.
//
// profile.moreOf / lessOf: recipe names they rated "More of this" / "Less of this".
// profile.lastKinds: recipe names in their last plan, whether or not those dates have happened yet.
// profile.did: recipe names they've been on, oldest first. profile.been: venue ids they've visited.

export const liked = (t, profile) => !!profile.moreOf?.includes(t.name);
export const disliked = (t, profile) => !!profile.lessOf?.includes(t.name);

// Last time's kinds wait until every other kind has been tried, unless they asked for more of it.
export const lastTime = (t, profile) => !!profile.lastKinds?.includes(t.name) && !liked(t, profile);

const alike = (a, b) => {
  const both = a.interests.filter((i) => b.interests.includes(i)).length;
  return both / (new Set([...a.interests, ...b.interests]).size || 1);
};

// Added to a recipe's interest score, which runs from 0 to about 5.
// A liked recipe goes ahead of any interest match, and recipes like it move up a little. A disliked one is
// kept only as a last resort. One they did and never rated waits its turn, so two plans aren't the same plan.
export function lean(t, profile, all) {
  if (disliked(t, profile)) return -100;
  const nearest = (names) => Math.max(0, ...all.filter((x) => names?.includes(x.name)).map((x) => alike(t, x)));
  const last = profile.did?.lastIndexOf(t.name) ?? -1;
  const again = last < 0 ? 0 : 0.01 * (last + 1); // between two liked recipes, the one done longest ago
  if (liked(t, profile)) return 6 - again;
  return 1.5 * nearest(profile.moreOf) - nearest(profile.lessOf) - (last < 0 ? 0 : 1.5 + again);
}
