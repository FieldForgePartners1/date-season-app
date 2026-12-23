// What Mallow will cost after the pilot. One source for the pricing page, the planner's plan card and
// the team stats. The pilot shows these prices; it takes no payment.
export const DATES_PER_MONTH = 2;
export const EXTRA_DATE = 10;

export const SINGLE_DATE = 29;

// Three groups, in the order people meet them: a first try, one-off dates, then a subscription.
export const GROUPS = [
  { id: 'first', name: 'First date', note: 'Meeting someone? Start small.' },
  { id: 'oneoff', name: 'One-off dates', note: 'Paid once. Nothing renews. Both can be gifts.' },
  { id: 'sub', name: 'Subscriptions', note: 'Dates every month, planned for you.' },
];

export const PLANS = [
  { id: 'meet', group: 'first', name: 'Pick a spot', price: 10, per: 'first try', perOuting: 10, href: '/meet', addOn: { price: 19, name: 'Make it longer' },
    blurb: 'You each share a few preferences and Mallow picks one place for about an hour. Going well? Add up to two more stops for $19.',
    includes: ['One real, open place that fits you both', 'Nobody shares their address', 'Make it longer: +$19 for up to two more stops ($29 in all)'] },
  { id: 'single', group: 'oneoff', name: 'One date', price: SINGLE_DATE, per: 'once', perOuting: SINGLE_DATE, single: true, giftable: true,
    blurb: 'One date, planned and checked, hidden behind a clue.',
    includes: ['1 date on the day you pick, planned from real places near you', 'Clues, puzzles and challenges', 'As a gift: your note, the day it opens, a printable card'] },
  { id: 'gift', group: 'oneoff', name: 'A month of 4 dates', price: 69, per: 'once', perOuting: 17.25, oneTime: true, giftable: true,
    blurb: 'Four dates in a month, paid once, on days you pick. Nothing renews.',
    includes: ['4 dates, planned and checked', 'As a gift: your note, the day it opens, a printable card', 'Never renews or charges again'] },
  { id: 'monthly', group: 'sub', name: 'Mallow Monthly', price: 39, per: 'a month', perOuting: 19.5, best: true,
    blurb: 'Two planned dates every month. Add a third any month for $10.',
    includes: ['2 dates a month, planned from real places near you', 'Clues, puzzles and challenges for each', 'Add a date any month for $10', 'Move, skip or pause from your planner page'] },
  { id: 'annual', group: 'sub', name: 'Mallow Yearly', price: 390, per: 'a year', perMonth: 32.5, saves: 78, savePct: 17,
    blurb: 'The same as Monthly, for a year. Saves 17%: about $32.50 a month.',
    includes: ['Everything in Monthly', '24 dates over the year', 'Add a date any month for $10'] },
];
export const PLAN_IDS = [...PLANS.map((p) => p.id), 'none'];
export const planById = (id) => PLANS.find((p) => p.id === id) ?? null;

// What this season would cost on each plan: the pilot's real usage, priced. Never a bill.
export function usageFor(season) {
  const removed = new Set(season.removed ?? []);
  const dates = (season.draft?.dates ?? []).filter((d) => !removed.has(d.date));
  const opened = dates.filter((d) => season.progress?.unlocked?.[d.date]).length;
  const extra = Math.max(0, dates.length - DATES_PER_MONTH);
  return {
    dates: dates.length, opened, extra,
    monthly: 39 + extra * EXTRA_DATE,
    oneMonthFits: dates.length <= DATES_PER_MONTH,
  };
}
