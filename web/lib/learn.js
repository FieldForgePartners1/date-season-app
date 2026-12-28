// What Mallow remembers between plans. A new plan learns from an earlier one only when the person signing up
// says it's for the same people and holds that plan's private link. It takes kinds of date and places, never
// names, clues, photos or notes. The answers they've had come along too, only so none is used again: they stay on
// the server, because some may belong to dates still ahead.
import { store } from './store.js';
import { byPlannerToken, byCoupleToken, pastDates, plannedKinds, giftSealed } from './seasons.js';
import { circleOf, samePeople } from './again.js';

const EMPTY = { moreOf: [], lessOf: [], did: [], been: [], themes: [], answers: [], lastKinds: [] };
const MAX_CHAIN = 24, MAX_BEEN = 60, MAX_ANSWERS = 100;
const last = (list, x) => [...list.filter((y) => y !== x), x];

// Plans for the same people form a chain (learned.from). It's read from the oldest on, so a date rated after
// the next plan was made still counts. If an earlier plan was deleted, the copy taken from it is used.
export async function tasteOf(season, now = new Date(), depth = 0) {
  const from = season.learned?.from && depth < MAX_CHAIN ? await store.get(season.learned.from).catch(() => null) : null;
  let { moreOf, lessOf, did, been, themes, answers, lastKinds } = from ? await tasteOf(from, now, depth + 1) : { ...EMPTY, ...season.learned };
  if (season.status === 'live') {
    if (season.profile?.theme) themes = last(themes, season.profile.theme);
    // Everything that plan holds, not only what's behind them: the next one is often made before the last is over.
    for (const w of [season.draft?.opener?.keyword, ...(season.draft?.dates ?? []).map((d) => d.keyword)]) if (w) answers = last(answers, w);
    const kinds = plannedKinds(season);
    if (kinds.length) lastKinds = kinds;
  }
  for (const d of pastDates(season, now)) {
    if (d.over && d.kind) did = last(did, d.kind);
    for (const v of d.venues) been = last(been, v);
    if (!d.verdict || !d.kind) continue;
    moreOf = moreOf.filter((k) => k !== d.kind); lessOf = lessOf.filter((k) => k !== d.kind);
    if (d.verdict === 'more') moreOf.push(d.kind); else lessOf.push(d.kind);
  }
  return { moreOf, lessOf, did, been: been.slice(-MAX_BEEN), themes, answers: answers.slice(-MAX_ANSWERS), lastKinds };
}

// The private link is the proof they may use that plan. Wrapped gifts and unshared plans give nothing away.
async function open({ kind, token } = {}, now) {
  const s = await (kind === 'planner' ? byPlannerToken : byCoupleToken)(String(token ?? '')).catch(() => null);
  return s?.status === 'live' && !(kind !== 'planner' && giftSealed(s, now)) ? s : null;
}
const everyone = (s) => [s.names?.planner ?? '', ...(s.guests?.length ? s.guests.map((g) => g.name) : [s.names?.partner ?? ''])];

// For createSeason: input.again = { kind, token }. Null means start fresh.
export async function learnFrom(input, now = new Date()) {
  if (!input?.again?.token) return null;
  const s = await open(input.again, now);
  if (!s || circleOf(s.profile) !== circleOf(input)) return null;
  const coming = input.group || input.family ? input.guests : [input.partnerName];
  if (!samePeople(everyone(s), Array.isArray(coming) ? coming : [])) return null;
  return { from: s.id, ...(await tasteOf(s, now)) };
}

const month = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
function label(s, kind) {
  const all = everyone(s).filter(Boolean);
  if (s.guests?.length) return all.length > 3 ? `${all.slice(0, 3).join(', ')} +${all.length - 3}` : all.join(', ');
  if (kind === 'planner' && s.names?.partner) return s.names.partner;
  return all.length === 2 ? all.join(' & ') : `“${s.draft?.title ?? 'Your last plan'}”`;
}

// The earlier plans to offer at signup, newest first, one per chain of plans for the same people.
export async function pastPlans(items, now = new Date()) {
  const found = new Map();
  await Promise.all(items.map(async (it) => {
    const kind = it?.kind === 'planner' ? 'planner' : 'couple';
    const token = String(it?.token ?? '');
    const s = await open({ kind, token }, now);
    // Offered even before its first date: its answers and kinds of date are worth steering clear of already.
    if (!s || !(s.learned || s.draft?.dates?.length)) return;
    const had = found.get(s.id);
    if (!had) found.set(s.id, { s, kind, token, tokens: [token] });
    else { had.tokens.push(token); if (kind === 'planner') Object.assign(had, { s, kind, token }); }
  }));
  // An earlier plan in a chain is reached through the latest one, so only that one is offered.
  const list = [...found.values()].sort((a, b) => b.s.createdAt.localeCompare(a.s.createdAt));
  const hidden = new Set();
  for (const x of list) {
    if (hidden.has(x.s.id)) continue;
    let up = x.s.learned?.from;
    for (let i = 0; up && i < MAX_CHAIN; i++) {
      if (found.has(up) && !hidden.has(up)) { hidden.add(up); x.tokens.push(...found.get(up).tokens); }
      up = (found.get(up)?.s ?? await store.get(up).catch(() => null))?.learned?.from;
    }
  }
  const out = await Promise.all(list.filter((x) => !hidden.has(x.s.id)).slice(0, 4).map(async ({ s, kind, token, tokens }) => {
    const people = everyone(s);
    const p = s.profile;
    return {
      kind, token, tokens, who: label(s, kind), when: month(p.dates?.at(-1)?.date ?? s.createdAt.slice(0, 10)), circle: circleOf(p), names: people,
      vibe: p.vibe ?? 'romantic', themes: (await tasteOf(s, now)).themes, // the ones they've had, marked at signup
      ...(s.guests?.length ? { guests: people.filter((n) => n && n !== (s.viewer ?? s.names?.planner)) } : p.family && s.names?.partner ? { guests: [s.names.partner] } : {}),
      ...(p.family ? { youngest: p.family.youngest, familySize: p.family.size } : {}),
    };
  }));
  const same = (x) => out.filter((y) => y.who === x.who).length > 1;
  return out.map(({ when, ...x }) => ({ ...x, who: same({ who: x.who }) ? `${x.who} (${when})` : x.who }));
}
