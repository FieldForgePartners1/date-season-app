// Planner edits. Every edit runs on a copy of the season, then the whole season is checked again by the
// same validator that checked the first plan (opening hours, travel between stops, sunset, show times,
// no answer or venue named in the clue). A change that breaks a date that was passing is refused with the
// reason, and nothing is saved. Dates whose clue has opened on a shared season are locked.
import { ANY_STOP } from './steps.js';
import { endsTooLate, hasMinors } from '@date-season/engine/family';
import { validateSeason, shortlistFor, draftSeason, hadBefore } from '@date-season/engine';
import { themeBrief, themeTwist } from '@date-season/engine/themes';
import { addTheme } from './themed.js';
import { SYSTEM } from '@date-season/engine/prompt';
import { NO_FIT } from '@date-season/engine/shortlist';
import { store } from './store.js';
import { scheduleFor } from './schedule.js';

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const clipText = (s, n = 600) => String(s ?? '').trim().slice(0, n);
const fail = (errors) => ({ ok: false, errors: [].concat(errors) });

// Re-check the season, leaving out removed dates. Results drive what the couple sees.
export function revalidate(season) {
  const removed = new Set(season.removed ?? []);
  const shortlist = { ...season.shortlist, dates: season.shortlist.dates.filter((d) => !removed.has(d.date)) };
  const draft = { ...season.draft, dates: season.draft.dates.filter((d) => !removed.has(d.date)) };
  season.results = validateSeason(season.profile, shortlist, draft).map((r) => withOverride(season, r));
  return season;
}

// ---------- "Use it anyway" ----------
// The planner may accept a failed check with a reason ("I called, they're open late"). It covers exactly the
// problems they were shown: anything new that goes wrong on that date fails as usual.
// Never accepted: a plan that is broken rather than risky, anything about kids coming, and in a both-surprised
// plan, a booking nobody would be told to make.
const BROKEN = /not in the shortlist|is not a candidate for|^expected \d+ stops|is not after arrive|must be one uppercase word|draft skipped this date|uses unknown spot|mode B date has booking tasks/;
const KIDS = /family plan with kids|too late for the youngest|alcohol|romantic/;
const canAccept = (season, e) => !BROKEN.test(e) && !(KIDS.test(e) && hasMinors(season.profile));
function withOverride(season, r) {
  const o = season.overrides?.[r.date];
  if (!o || r.ok || !r.errors.every((e) => o.errors.includes(e) && canAccept(season, e))) return r;
  return { ...r, ok: true, errors: [], accepted: r.errors };
}
// What an override could do for a failed date: 'use' it as it is, look 'farther' for a day with no places, or null.
export function overrideKind(season, date) {
  const r = season.results?.find((x) => x.date === date);
  if (!r || r.ok) return null;
  if (!season.shortlist.dates.find((x) => x.date === date)?.template) return 'farther';
  return r.errors.length && r.errors.every((e) => canAccept(season, e)) ? 'use' : null;
}
const FARTHER_MIN = 15;

// Is the wording all that's wrong? Then the places can stay.
const WORDS = /appears in the teaser or clue|names a venue|must be one uppercase word|gives away the show/;
export const onlyWords = (season, date) => {
  const errors = season.results?.find((x) => x.date === date)?.errors ?? [];
  return errors.length > 0 && errors.every((e) => WORDS.test(e));
};

// Validator messages, in words a planner would use.
export function plain(e) {
  let m;
  if (/^No template could be filled/.test(e)) return NO_FIT; // how plans made before 2026-12-27 stored it
  if ((m = e.match(/^leg (.+) -> (.+) is about (\d+) min/))) return `${m[2]} is about ${m[3]} minutes from ${m[1]}. Stops need to be within 20 minutes of each other.`;
  if ((m = e.match(/^only (\d+) min to get from (.+) to (.+), about (\d+) min needed/))) return `There are only ${m[1]} minutes to get from ${m[2]} to ${m[3]}; it takes about ${m[4]}.`;
  if ((m = e.match(/^(.+): (\d\d:\d\d)-(\d\d:\d\d) falls outside the date window/))) return `${m[1]} would run outside the date's time.`;
  if ((m = e.match(/^(.+): outdoor stop runs to (.+), after sunset \((.+)\)/))) return `${m[1]} is outdoors and would run past sunset (${m[3]}).`;
  if ((m = e.match(/^(.+): arrives (.+), too late for the (.+) show/))) return `You'd reach ${m[1]} too late for the ${m[3]} show.`;
  if ((m = e.match(/^(.+): leaves (.+), before the show ends/))) return `You'd have to leave ${m[1]} before the show ends.`;
  if ((m = e.match(/^the answer "(.+)" appears in the teaser or clue/))) return `The answer "${m[1]}" appears in the teaser or clue, which gives it away.`;
  if ((m = e.match(/^(teaser|clue) names a venue \("(.+)"\)/))) return `The ${m[1]} names ${m[2]}, which gives it away.`;
  if (/friends season uses romantic language/.test(e)) return 'It uses romantic language, and this plan is platonic.';
  if (/stranger/.test(e)) return 'It sends someone to talk to a stranger, and kids are coming.';
  if (/adult language/.test(e)) return 'It isn’t right for the kids coming.';
  if (/ends too late for the youngest/.test(e)) return 'That runs too late for the youngest person coming. Try an earlier time.';
  if (/draft skipped this date/.test(e)) return 'I didn’t finish planning this one.';
  if (/mentions alcohol/.test(e)) return 'It mentions alcohol, which this app keeps out.';
  if ((m = e.match(/^(.+): (\w+) hours (.+) don't cover (.+)$/))) return `${m[1]} is open ${m[3]} on ${m[2][0].toUpperCase()}${m[2].slice(1)}s, and the plan has you there ${m[4]}.`;
  if ((m = e.match(/^(.+): (.*closed.*)$/i))) return `${m[1]} is closed then (${m[2]}).`;
  return e.charAt(0).toUpperCase() + e.slice(1) + (/[.!?]$/.test(e) ? '' : '.');
}

// Problems as this planner may see them. In a both-surprised plan they name no place and no answer.
export function problems(season, errors) {
  if (season.profile.mode !== 'B') return errors.map(plain);
  return [...new Set(errors.map((e) => {
    if (/^No template could be filled/.test(e) || e === NO_FIT) return NO_FIT;
    if (/after sunset/.test(e)) return 'An outdoor stop would run past sunset.';
    if (/^leg |^only \d+ min to get|from home/.test(e)) return 'Some of the driving is too long for the plan.';
    if (/ show$|before the show ends|show tickets/.test(e)) return 'The times don’t fit the show.';
    if (/outside the date window/.test(e)) return 'A stop would run outside the date’s time.';
    if (/teaser|clue|answer|keyword/.test(e)) return 'The clue gives too much away.';
    if (/: closed |hours .+ don't cover/.test(e)) return 'One of the stops looks closed then.';
    if (/alcohol|romantic/.test(e)) return plain(e);
    return 'Part of the plan didn’t pass a check.';
  }))];
}

// Which alternatives for a stop would pass every check? Pure: simulates each swap on a copy.
export function swapOptions(season, date, i) {
  const win = season.shortlist.dates.find((x) => x.date === date);
  const d = season.draft.dates.find((x) => x.date === date);
  const slot = win?.slots?.[i]; const cur = d?.stops?.[i];
  if (!slot || !cur) return [];
  return slot.candidates.filter((c) => c.key !== cur.venueId && c.venueId !== cur.venueId).map((c) => {
    const trial = { ...season, draft: { ...season.draft, dates: season.draft.dates.map((x) => (x.date !== date ? x : { ...x, stops: x.stops.map((st, j) => (j === i ? { ...st, venueId: c.key } : st)) })) } };
    const r = revalidate({ ...trial }).results.find((x) => x.date === date);
    return { key: c.key, name: c.name, category: c.category, rating: c.rating ?? null, minutes: c.minutesFromHome ?? null, fits: !!r?.ok, why: r?.ok ? null : plain(r?.errors?.[0] ?? 'does not fit') };
  }).sort((a, b) => Number(b.fits) - Number(a.fits) || (Number(b.rating) || 0) - (Number(a.rating) || 0));
}

export function lockedReason(season, date, now = new Date()) {
  if (season.status !== 'live' || season.kept) return null; // kept plans have no clues to go out
  if (season.progress?.unlocked?.[date]) return 'Already solved, so it is locked.';
  const win = season.shortlist?.dates?.find((x) => x.date === date);
  if (!win) return null;
  const t = scheduleFor(date, win.start, season.profile.timezone);
  if (now >= (season.profile.clueStyle === 'sequence' ? t.riddle : t.clue)) return 'Its clue is already open, so it is locked.';
  if (season.profile.clueStyle === 'sequence' && now >= t.code) return 'Its coded message has already gone out, so it is locked.';
  return null;
}

const candidate = (win, slotIndex, key) => win?.slots?.[slotIndex]?.candidates.find((c) => c.key === key || c.venueId === key);

// One small AI request about a single date. Returns parsed JSON.
async function askJson(complete, season, win, d, instruction) {
  const others = season.draft.dates.filter((x) => x.date !== d.date).map((x) => x.keyword);
  const ctx = {
    theme: themeBrief(season.profile.theme), ...(themeTwist(season.profile.theme, win.air) ? { themeThatDay: themeTwist(season.profile.theme, win.air) } : {}),
    spice: season.profile.spice, difficulty: season.profile.difficulty, keywords: season.profile.keywords, mode: season.profile.mode, ages: season.profile.ages ?? null, vibe: season.profile.vibe ?? 'romantic', ...(season.profile.family ? { family: { ...season.profile.family, budgetIs: 'total for the whole family' } } : {}), moreOf: season.profile.moreOf ?? [], lessOf: season.profile.lessOf ?? [],
    date: d.date, window: `${win.start}-${win.end}`, template: win.templateName,
    stops: d.stops.map((s, i) => { const c = candidate(win, i, s.venueId); return { name: c?.name, category: c?.category, arrive: s.arrive, leave: s.leave, whatToDo: s.whatToDo }; }),
    current: { teaser: d.teaser, clue: d.clue, hint: d.hint, keyword: d.keyword },
    answersUsedOnOtherDates: others, ...(season.profile.hadAnswers?.length ? { answersAlreadyHad: season.profile.hadAnswers } : {}),
  };
  const raw = await complete(SYSTEM, [{ role: 'user', content: `${instruction}\nReply with ONLY a JSON object.\n\n${JSON.stringify(ctx)}` }]);
  return JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
}

// A failed date is being fixed in the background (see fix.js). That job may run for 5 minutes, so an older
// marker belongs to one that was cut off. Edits wait: one that takes a minute would save over the fix.
const FIX_STALE_MS = 5.5 * 6e4;
export const isFixing = (season, now = Date.now()) => !!season.fixing && now - Date.parse(season.fixing.at) < FIX_STALE_MS;

export async function editSeason(season, edit, opts = {}) {
  if (isFixing(season)) return fail('I’m still fixing a date. Try again in a minute.');
  const r = await applyEdit(season, edit, opts);
  if (r.ok) await store.put(season);
  return r;
}

// The edit itself, without saving. The season is changed only when the edit goes through.
export async function applyEdit(season, edit, { complete = null, now = new Date() } = {}) {
  if (!['ready', 'live'].includes(season.status)) return fail('These dates cannot be edited right now.');
  const date = String(edit?.date ?? '');
  const lock = lockedReason(season, date, now);
  if (lock) return fail(lock);

  const next = structuredClone(season);
  next.removed ??= [];
  const d = next.draft.dates.find((x) => x.date === date);
  const win = next.shortlist.dates.find((x) => x.date === date);
  // A day no places were found for has no draft yet: it can be planned (another time or day) or taken out.
  if (!win || (!d && !['time', 'move', 'remove', 'restore', 'override'].includes(edit.kind))) return fail('That date is not in this plan.');
  const wasOk = next.results.find((r) => r.date === date)?.ok;
  let target = date; let message = '';

  let kind = edit.kind;
  if (kind === 'time' && !d) { // nothing to shift, so look for places at the new time
    if (!HHMM.test(edit.start ?? '')) return fail('Pick a start time.');
    const newEnd = mins(win.end) + mins(edit.start) - mins(win.start);
    if (newEnd > 23 * 60 + 59) return fail('That would run past midnight.');
    edit = { ...edit, end: hhmm(newEnd) };
    kind = 'move';
  }

  let reason = null;
  if (kind === 'override') {
    reason = clipText(String(edit.reason ?? '').replace(/\s+/g, ' '), 200);
    if (reason.length < 3) return fail('Add a reason first.');
    const can = overrideKind(next, date);
    if (!can) return fail(wasOk ? 'That date already works.' : 'This check can’t be skipped. Re-plan or remove it.');
    if (can === 'farther') kind = 'move'; // nothing to accept yet, so the reason buys a longer drive
  }

  switch (kind) {
    case 'override': {
      next.overrides = { ...next.overrides, [date]: { reason, at: now.toISOString(), errors: next.results.find((r) => r.date === date).errors } };
      message = 'You’re using it anyway.';
      break;
    }
    case 'unoverride': {
      if (!next.overrides?.[date]) return fail('There is nothing to undo.');
      if (season.status === 'live' && !next.results.some((r) => r.ok && r.date !== date)) return fail('You need at least one date.');
      delete next.overrides[date];
      message = 'Undone.';
      break;
    }
    case 'time': {
      if (!HHMM.test(edit.start ?? '')) return fail('Pick a start time.');
      const delta = mins(edit.start) - mins(win.start);
      const newEnd = mins(win.end) + delta;
      if (newEnd > 23 * 60 + 59) return fail('That would run past midnight.');
      if (endsTooLate(next.profile, hhmm(newEnd))) return fail(plain('ends too late for the youngest'));
      win.start = edit.start; win.end = hhmm(newEnd);
      for (const s of d.stops) { s.arrive = hhmm(mins(s.arrive) + delta); s.leave = hhmm(mins(s.leave) + delta); }
      const pd = next.profile.dates.find((x) => x.date === date); if (pd) { pd.start = win.start; pd.end = win.end; }
      message = `Moved to ${win.start}–${win.end}.`;
      break;
    }
    case 'swap': {
      const i = Number(edit.stop);
      const c = candidate(win, i, edit.venueId);
      if (!d.stops[i] || !c) return fail('That place is not one of the checked options for this stop.');
      const old = candidate(win, i, d.stops[i].venueId);
      d.stops[i].venueId = c.key;
      d.stops[i].whatToDo = ANY_STOP;
      if (complete) {
        try {
          const j = await askJson(complete, next, win, d, `The planner swapped stop ${i + 1} from "${old?.name}" to "${c.name}". Write a new "whatToDo" for that stop only (exactly one thing to do there, one or two short sentences, theme voice, follow every rule), and return the date's bookingTasks with any task about "${old?.name}" rewritten for "${c.name}" (keep the others as they are; an empty list if none). Return {"whatToDo": string, "bookingTasks": [string]}.`);
          if (j.whatToDo) d.stops[i].whatToDo = clipText(j.whatToDo);
          if (Array.isArray(j.bookingTasks)) d.bookingTasks = j.bookingTasks.map((t) => clipText(t, 300)).filter(Boolean).slice(0, 6);
        } catch { /* keep the plain note */ }
      }
      d.teaserMayBeStale = true;
      message = `Swapped in ${c.name}.`;
      break;
    }
    case 'text': {
      const f = edit.field;
      if (f === 'whatToDo') { const s = d.stops[Number(edit.stop)]; if (!s) return fail('No such stop.'); s.whatToDo = clipText(edit.value); }
      else if (f === 'bookingTasks' || f === 'prepTasks') d[f] = [].concat(edit.value ?? []).map((t) => clipText(t, 300)).filter(Boolean).slice(0, 8);
      else if (f === 'keyword') d.keyword = String(edit.value ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 20);
      else if (['teaser', 'clue', 'hint'].includes(f)) { d[f] = clipText(edit.value); if (f === 'teaser') delete d.teaserMayBeStale; }
      else return fail('That cannot be edited.');
      if (f === 'keyword' && !d.keyword) return fail('The answer needs at least one letter.');
      message = 'Saved.';
      break;
    }
    case 'rewrite': {
      if (!complete) return fail('The clue writer is not connected on this server.');
      let j;
      // Optional direction from the planner ("easier", "mention our dog Max"). It steers tone and content
      // but never overrides the rules (no place names in clues, vibe, spoilers).
      const guidance = String(edit.guidance ?? '').replace(/\s+/g, ' ').replace(/"/g, "'").trim().slice(0, 240);
      const keep = !!edit.keepAnswer && !!d.keyword;
      const steer = guidance ? ` The planner asked for this change: "${guidance}". Follow it as far as the rules allow; the rules win if they conflict.` : '';
      const taken = [...(next.profile.hadAnswers ?? []), ...next.draft.dates.filter((x) => x.date !== date).map((x) => x.keyword)];
      const ask = (more = '') => askJson(complete, next, win, d, keep
          ? `Rewrite the teaser, clue and hint for this one date. Keep the same keyword answer "${d.keyword}". Make them clearly different from the current ones.${steer} Follow every rule. Return {"teaser": string, "clue": string, "hint": string, "clueAnswer": string, "keyword": "${d.keyword}"}.`
          : `Write a fresh puzzle for this one date: a new teaser, clue, hint and one-word keyword answer, different from the current ones, answersUsedOnOtherDates and answersAlreadyHad.${steer}${more} Follow every rule. Return {"teaser": string, "clue": string, "hint": string, "clueAnswer": string, "keyword": string}.`);
      try {
        j = await ask();
        // One more try for an answer they've had. After that a repeat is better than no new clue.
        if (!keep && hadBefore(j?.keyword, taken)) j = await ask(` "${j.keyword}" has been used before, so pick another word.`).then((x) => (x?.clue && x?.keyword ? x : j)).catch(() => j);
      } catch { return fail('The clue writer did not answer. Try again in a moment.'); }
      if (!j?.clue || !j?.keyword) return fail('The clue writer sent something unusable. Try again.');
      Object.assign(d, { teaser: clipText(j.teaser) || d.teaser, clue: clipText(j.clue), hint: clipText(j.hint), clueAnswer: clipText(j.clueAnswer, 80), keyword: keep ? d.keyword : String(j.keyword).toUpperCase().replace(/[^A-Z]/g, '') });
      delete d.teaserMayBeStale;
      message = 'New clue written.';
      break;
    }
    case 'remove': {
      const left = next.draft.dates.filter((x) => !next.removed.includes(x.date) && x.date !== date);
      if (d && !left.length) return fail('You need at least one date.');
      next.removed.push(date);
      message = 'Date removed. You can put it back.';
      break;
    }
    case 'restore': {
      next.removed = next.removed.filter((x) => x !== date);
      message = 'Date is back.';
      break;
    }
    case 'move': {
      // New day (or the same day, re-planned): fresh places for that day, then a fresh plan for it.
      if (!complete) return fail('The clue writer is not connected on this server.');
      const newDate = String(edit.newDate ?? date);
      if (!ISO.test(newDate)) return fail('Pick a day.');
      if (Date.parse(`${newDate}T23:59:59Z`) < now.getTime()) return fail('That day has passed.');
      if (newDate !== date && next.draft.dates.some((x) => x.date === newDate)) return fail('You already have a date that day.');
      if (lockedReason(next, newDate, now)) return fail('That day’s clue would already be open. Pick a later day.');
      const start = HHMM.test(edit.start ?? '') ? edit.start : win.start;
      const end = HHMM.test(edit.end ?? '') ? edit.end : win.end;
      if (end <= start) return fail('The end time must be after the start.');
      if (endsTooLate(next.profile, end)) return fail(plain('ends too late for the youngest'));
      const usedTemplates = next.shortlist.dates.filter((x) => x.template && x.date !== date && !next.removed.includes(x.date)).map((x) => x.template);
      const hadAnswers = [...(next.profile.hadAnswers ?? []), next.draft.opener?.keyword, ...next.draft.dates.map((x) => x.keyword)].filter(Boolean);
      const one = { ...next.profile, usedTemplates, hadAnswers, dates: [{ date: newDate, start, end, ...(win.farOk ? { farOk: true } : {}) }] };
      if (reason) {
        const far = Math.max(one.travel.minutes, one.travel.farMinutes ?? 0) + FARTHER_MIN;
        one.travel = { ...one.travel, minutes: far, farMinutes: far };
      }
      const sl = await shortlistFor(one);
      const slDate = sl.dates[0];
      if (!slDate?.template) return fail(`${slDate?.error ?? NO_FIT} ${reason ? 'I looked farther away too. ' : ''}Try an earlier start or another day.`);
      if (reason) slDate.farApproved = true;
      const { draft } = await draftSeason(one, sl, complete, { opener: false });
      const nd = draft?.dates?.find((x) => x.date === newDate);
      if (!nd) return fail('The planner could not build that day. Try another day or time.');
      next.shortlist.dates = [...next.shortlist.dates.filter((x) => x.date !== date && x.date !== newDate), slDate].sort((a, b) => a.date.localeCompare(b.date));
      next.draft.dates = [...next.draft.dates.filter((x) => x.date !== date), nd].sort((a, b) => a.date.localeCompare(b.date));
      next.profile.dates = [...next.profile.dates.filter((x) => x.date !== date && x.date !== newDate), one.dates[0]].sort((a, b) => a.date.localeCompare(b.date));
      next.removed = next.removed.filter((x) => x !== date && x !== newDate);
      target = newDate;
      for (const m of ['overrides', 'fixes']) if (next[m]) { delete next[m][date]; delete next[m][newDate]; } // they were about the old plan
      if (reason) next.overrides = { ...next.overrides, [newDate]: { reason, at: now.toISOString(), errors: [], farther: true } };
      message = reason ? 'Planned a little farther away.' : newDate === date ? 'Re-planned with new places and a new clue.' : 'Moved and re-planned.';
      break;
    }
    default: return fail('Unknown change.');
  }

  addTheme(next); // a date planned again needs its game, question and fact back
  revalidate(next);
  const after = next.results.find((r) => r.date === target);
  if (!['remove', 'restore', 'unoverride'].includes(kind) && after && !after.ok && (wasOk !== false || kind === 'move')) {
    return fail(['That change does not work.', ...problems(next, after.errors)]);
  }
  next.edits = (next.edits ?? 0) + 1;
  next.log.push({ at: now.toISOString(), msg: `Edit (${edit.kind}) ${date}${target !== date ? ` -> ${target}` : ''}: ${message}` });
  Object.assign(season, next);
  return { ok: true, message, date: target };
}
