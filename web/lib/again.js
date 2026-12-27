// "Same people as last time?" at signup. Pure: the wizard and the server use the same rules, so what the
// screen says will carry over is what does.

// What kind of relationship a plan is for. Tastes only carry inside one: what you like with a partner says
// little about a night with a friend, and isn't the friend's business.
// Takes a saved profile or the signup form.
export const circleOf = (p) => (p?.family ? 'family' : p?.group || p?.party?.kind === 'group' ? 'group' : p?.vibe === 'friends' ? 'friends' : 'couple');

const norm = (s) => String(s ?? '').trim().toLowerCase();
// Names are optional, so this only says no when it can tell: every earlier name is known, and most of the
// people coming now aren't among them. known = everyone on the earlier plan; coming = everyone but the planner.
export function samePeople(known, coming) {
  const before = (known ?? []).map(norm);
  const now = (coming ?? []).map(norm).filter(Boolean);
  if (!now.length || before.length < 2 || before.some((x) => !x)) return true;
  return now.filter((x) => before.includes(x)).length * 2 >= now.length;
}

// "Plan our next date" passes the plan it came from after the #, which browsers never send to a server.
export const againHash = (kind, token) => (token ? `#with=${kind === 'planner' ? 'p' : 's'}.${token}` : '');
export function readAgain(hash) {
  const m = String(hash ?? '').match(/^#with=([ps])\.([\w~-]{10,80})$/);
  return m ? { kind: m[1] === 'p' ? 'planner' : 'couple', token: m[2] } : null;
}
