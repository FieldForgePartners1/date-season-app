// What Mallow will cost after the pilot. One source for the pricing page, the planner's plan card and
// the team stats. The pilot shows these prices; it takes no payment.
export const DATES_PER_MONTH = 2;
export const EXTRA_DATE = 10;

export const SINGLE_DATE = 29;

export const PLANS = [
  { id: 'single', name: 'One date', price: SINGLE_DATE, per: 'once', perOuting: SINGLE_DATE, single: true, giftable: true,
    blurb: 'One date, planned and checked. Try Mallow, or give it as a present.',
    includes: ['1 date on the day you pick, planned from real places near you', 'Clues, puzzles and challenges', 'As a gift: your note, the day it opens, a printable card', 'Never renews or charges again'] },
  { id: 'monthly', name: 'Mallow Monthly', price: 39, per: 'a month', perOuting: 19.5, best: true,
    blurb: 'Two planned dates every month. Add a third any month for $10.',
    includes: ['2 dates a month, planned from real places near you', 'Clues, puzzles and challenges for each', 'Add a date any month for $10', 'Move, skip or pause from your planner page'] },
  { id: 'annual', name: 'Mallow Yearly', price: 390, per: 'a year', perMonth: 32.5, saves: 78,
    blurb: 'The same as Monthly, for a year. About $32.50 a month: two months free.',
    includes: ['Everything in Monthly', '24 dates over the year', 'Add a date any month for $10'] },
  { id: 'gift', name: 'One month', price: 69, per: 'once', perOuting: 34.5, oneTime: true, giftable: true,
    blurb: 'One month, two dates, paid once. Nothing renews. Made to give.',
    includes: ['2 dates, planned and checked', 'A personal message on the invitation', 'Pick the day it opens, plus a printable gift card', 'Never renews or charges again'] },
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
