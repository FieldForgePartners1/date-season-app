// What to wear for what the date involves, whatever the weather. Written by code from the kind of place, not by the AI,
// because the surprised partner reads it before the reveal: it may say what to put on, never why, where, or that
// something is outdoors. The sentences are broad on purpose: each fits several kinds of date.
const KINDS = [
  // [kind, what the place's category or the stop's role says], first match wins.
  ['rugged', /hiking|state park|national (park|forest)|nature|preserve|mountain|trail/],
  ['splash', /beach|canoe|kayak|water park/],
  ['spa', /\bspa\b|sauna/],
  ['messy', /pottery|cooking (class|school)|cook-off|art studio/],
  ['active', /climbing|kart|skating|pickleball|dance (school|class)|trampoline|laser tag|bowling|driving range/],
  ['dressy', /steak ?house|french restaurant|theater show|performing arts|concert hall|classical|jazz|candlelit/],
  ['feet', /\bpark\b|garden|zoo|aquarium|boat tour|tourist attraction|landmark|market|miniature golf|museum/],
];
const SOCKS = /bowling|skating|trampoline/;

// The strongest need of the day speaks; a dressier stop adds to it.
const TEXT = {
  rugged: 'Sturdy shoes and clothes you can move in. Bring water.',
  splash: 'Shoes and clothes that can get a little wet. Bring a dry layer.',
  active: 'Clothes you can move in and closed-toe shoes.',
  messy: 'Something you don’t mind getting a little messy.',
  spa: 'Something comfy that’s easy to change out of.',
  feet: 'Comfortable shoes. You’ll be on your feet for a while.',
};
const ORDER = Object.keys(TEXT);

const words = (s) => String(s ?? '').toLowerCase().replace(/_/g, ' ');
const kindOf = (text) => KINDS.find(([, re]) => re.test(text))?.[0] ?? null;

// stops: the chosen stops in order, as [{ category, role, home, outdoor }]. Returns one or two short sentences, or null.
export function dressText(stops) {
  // Out and about, a place's own category decides. At home there is none, so the stop's role does.
  const said = stops.map((s) => words(s.home ? s.role : s.category));
  const kinds = said.map((t, i) => kindOf(t) ?? (stops[i].outdoor ? 'feet' : null));
  const main = ORDER.find((k) => kinds.includes(k));
  const dressy = kinds.lastIndexOf('dressy');
  const socks = said.some((t) => SOCKS.test(t)) ? ' Wear socks.' : '';
  if (!main) return dressy >= 0 ? 'Dress up a little.' : null;
  if (dressy < 0) return TEXT[main] + socks;
  if (main === 'feet') return 'Dress up a little, in comfortable shoes.';
  // Something to get sweaty or messy in, and a nicer stop: say which comes first.
  return dressy > kinds.lastIndexOf(main) ? `${TEXT[main]}${socks} Bring something nicer to change into.` : `Dress up a little to start. For later, bring: ${TEXT[main][0].toLowerCase()}${TEXT[main].slice(1)}${socks}`;
}

// For one planned date. Reads the stops as they are now, so a swapped stop changes the note.
export function dressNote(season, d) {
  const slots = season.shortlist?.dates?.find((x) => x.date === d.date)?.slots ?? [];
  return dressText((d.stops ?? []).map((st, i) => {
    const c = slots[i]?.candidates?.find((x) => x.key === st.venueId || x.venueId === st.venueId) ?? {};
    return { category: c.category, home: c.home, outdoor: c.outdoor, role: slots[i]?.role };
  }));
}
