// Dates that need a fix are fixed without being asked: each one is planned again once. If the new plan
// doesn't pass either, the planner decides, and can use the date anyway with a reason (the "override" edit).
// Only before a plan is shared. Afterwards a repaired date would land on their page without the planner seeing it.
import { KEEP_DATES } from '@date-season/engine';
import { store } from './store.js';
import { completion } from './ai.js';
import { applyEdit, isFixing, lockedReason, onlyWords } from './edits.js';

// Planning one date takes about a minute, so none is started with less than this left.
const LAST_START_MS = 200e3;
const MAX_TRIES = 2; // a try that was cut off gets one more; one that finished doesn't


// Days offered beyond the plan's size are options, so once the plan is full an unfilled one isn't shown as a
// broken date. New plans never store them (pickBest); this covers plans made before that.
export function shownResults(season) {
  const all = season.results ?? [];
  const planned = (r) => !!season.shortlist.dates.find((d) => d.date === r.date)?.template;
  const full = all.filter(planned).length >= (season.profile.keepDates ?? KEEP_DATES);
  return full ? all.filter(planned) : all;
}

// Dates still waiting for their automatic fix.
export function datesToFix(season, now = new Date()) {
  if (season.status !== 'ready') return [];
  const today = now.toISOString().slice(0, 10);
  return shownResults(season)
    .filter((r) => !r.ok && r.date >= today && !lockedReason(season, r.date, now))
    .filter((r) => { const f = season.fixes?.[r.date]; return !f?.outcome && (f?.tries ?? 0) < MAX_TRIES; })
    .map((r) => r.date);
}

// Marks the plan as being fixed. Null when there is nothing to fix or a fix is already running.
export async function claimFix(season, now = new Date()) {
  const dates = datesToFix(season, now);
  if (!dates.length || isFixing(season, now.getTime())) return null;
  season.fixing = { id: Math.random().toString(36).slice(2), at: now.toISOString(), dates };
  await store.put(season);
  return season.fixing.id;
}

// Puts one date's new plan into the newest saved copy, so nothing saved meanwhile is lost.
function copyDate(to, from, date) {
  const swap = (a, b) => [...a.filter((x) => x.date !== date), ...b.filter((x) => x.date === date)].sort((x, y) => x.date.localeCompare(y.date));
  to.shortlist.dates = swap(to.shortlist.dates, from.shortlist.dates);
  to.draft.dates = swap(to.draft.dates, from.draft.dates);
  to.profile.dates = swap(to.profile.dates, from.profile.dates);
  to.results = from.results;
  to.log.push(from.log.at(-1));
}

// Long-running: call from a background task, after claimFix. Saves after every date so the page can follow.
export async function autoFix(id, claim, { complete = completion(), startedAt = Date.now() } = {}) {
  let season = await store.get(id);
  const mine = (s) => s?.fixing?.id === claim && s.status === 'ready';
  if (!mine(season)) return;
  for (const date of season.fixing.dates) {
    if (Date.now() - startedAt > LAST_START_MS) break; // the page asks again for the rest
    const why = season.results.find((r) => r.date === date)?.errors ?? [];
    season.fixes = { ...season.fixes, [date]: { tries: (season.fixes?.[date]?.tries ?? 0) + 1 } };
    await store.put(season);

    const trial = structuredClone(season);
    const passes = () => !!trial.results.find((r) => r.date === date)?.ok;
    try {
      // When only the words are wrong, new words keep the places. Otherwise, or if that fails, plan it again.
      if (onlyWords(trial, date)) await applyEdit(trial, { kind: 'rewrite', date }, { complete });
      if (!passes()) await applyEdit(trial, { kind: 'move', date }, { complete });
    } catch (e) { console.error('auto-fix', id, e?.message); }

    season = await store.get(id);
    if (!mine(season)) return; // started over, shared or deleted meanwhile
    const fixed = passes();
    if (fixed) copyDate(season, trial, date);
    season.fixes = { ...season.fixes, [date]: { ...season.fixes?.[date], outcome: fixed ? 'fixed' : 'failed', why } };
    season.log.push({ at: new Date().toISOString(), msg: `Automatic fix ${date}: ${fixed ? 'passed' : 'did not pass'}` });
    await store.put(season);
  }
  delete season.fixing;
  await store.put(season);
}
