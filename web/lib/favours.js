// The favour shop: personal marshmallows (🍡), won in Guess-offs, spent on IOUs the other person honours.
// Separate from the shared points (which only ever go up and set your rank).
import { randomUUID } from 'node:crypto';

export const START = 3;        // each of you starts with a few, so the shop works from date one
export const PER_WIN = 3;      // per Guess-off win (a tie pays both)
const clip = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

const COUPLE = [
  ['I pick dinner tonight', 3], ['I choose the movie, no vetoes', 3], ['Breakfast in bed', 6],
  ['10-minute back rub', 5], ['Skip one chore', 8], ['You plan the next date night', 12],
];
const FRIENDS = [
  ['You buy the next coffee', 3], ['I pick the playlist all day', 3], ['You carry the bags', 4],
  ['I choose the next game', 5], ['You do the dishes', 6], ['You plan the next hangout', 12],
];

export function catalogue(season) {
  const base = (season.profile?.vibe === 'friends' ? FRIENDS : COUPLE).map(([text, price], i) => ({ id: `d${i}`, text, price }));
  return [...base, ...(season.progress.favours?.custom ?? [])];
}

export function balances(season, tally) {
  const spent = { planner: 0, partner: 0 };
  for (const t of season.progress.favours?.tickets ?? []) spent[t.by] += t.price;
  return {
    planner: START + tally.planner * PER_WIN - spent.planner,
    partner: START + tally.partner * PER_WIN - spent.partner,
  };
}

export function favourView(season, tally) {
  return {
    balance: balances(season, tally), perWin: PER_WIN,
    items: catalogue(season),
    tickets: [...(season.progress.favours?.tickets ?? [])].reverse(),
  };
}

// action: buy {who, item} | done {ticket} | add {text, price} | remove {item}
export function favourAction(season, tally, input = {}) {
  const f = (season.progress.favours ??= { custom: [], tickets: [] });
  if (input.action === 'buy') {
    if (!['planner', 'partner'].includes(input.who)) return { ok: false, error: 'Who is buying?' };
    const item = catalogue(season).find((x) => x.id === input.item);
    if (!item) return { ok: false, error: 'That favour is gone.' };
    if (balances(season, tally)[input.who] < item.price) return { ok: false, error: 'Not enough marshmallows yet. Win a Guess-off!' };
    if (f.tickets.length >= 200) return { ok: false, error: 'That’s a lot of favours!' };
    f.tickets.push({ id: randomUUID().slice(0, 8), by: input.who, text: item.text, price: item.price, at: new Date().toISOString(), done: false });
    return { ok: true };
  }
  if (input.action === 'done') {
    const t = f.tickets.find((x) => x.id === input.ticket);
    if (!t) return { ok: false, error: 'Not found.' };
    t.done = !t.done;
    return { ok: true };
  }
  if (input.action === 'add') {
    const text = clip(input.text, 60), price = Math.round(Number(input.price));
    if (text.length < 3) return { ok: false, error: 'Say what the favour is.' };
    if (!(price >= 1 && price <= 30)) return { ok: false, error: 'Price it between 1 and 30.' };
    if (f.custom.length >= 12) return { ok: false, error: 'Twelve custom favours is the max.' };
    f.custom.push({ id: `c${randomUUID().slice(0, 6)}`, text, price, custom: true });
    return { ok: true };
  }
  if (input.action === 'remove') {
    const n = f.custom.length; f.custom = f.custom.filter((x) => x.id !== input.item);
    return n === f.custom.length ? { ok: false, error: 'Not found.' } : { ok: true };
  }
  return { ok: false, error: 'Unknown action.' };
}
