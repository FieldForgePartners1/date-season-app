// Step 3: check the AI's draft against the shortlist and the rules, in code.

import { coversWindow, parseHHMM } from './hours.js';
import { travelMinutes } from './geo.js';
import { endsTooLate, familyCopyProblems, latestEnd } from './family.js';

export const MAX_LEG_MIN = 20;

export function validateSeason(profile, shortlist, draft) {
  const results = [];
  const byDate = new Map(shortlist.dates.map((d) => [d.date, d]));
  const allNames = shortlist.dates.flatMap((d) => (d.slots ?? []).flatMap((s) => s.candidates.map((c) => c.name)));

  let farCount = 0;
  for (const date of [...(draft.dates ?? [])].sort((a, b) => a.date.localeCompare(b.date))) {
    const errors = [];
    const warnings = [];
    const sl = byDate.get(date.date);
    if (!sl || !sl.slots) {
      results.push({ date: date.date, ok: false, errors: ['date not in the shortlist'], warnings, stops: [] });
      continue;
    }
    const winStart = parseHHMM(sl.start);
    const winEnd = parseHHMM(sl.end);
    const stops = [];

    if ((date.stops ?? []).length !== sl.slots.length) {
      errors.push(`expected ${sl.slots.length} stops, got ${(date.stops ?? []).length}`);
    }

    let prev = null;
    (date.stops ?? []).forEach((stop, i) => {
      const slot = sl.slots[i];
      const venue = slot?.candidates.find((c) => c.key === stop.venueId || c.venueId === stop.venueId);
      if (!venue) {
        errors.push(`stop ${i + 1}: venueId ${stop.venueId} is not a candidate for "${slot?.role ?? '?'}" (invented or wrong slot)`);
        prev = null;
        return;
      }
      const a = parseHHMM(stop.arrive);
      const l = parseHHMM(stop.leave);
      if (!(l > a)) errors.push(`${venue.name}: leave ${stop.leave} is not after arrive ${stop.arrive}`);
      if (a < winStart || l > winEnd) errors.push(`${venue.name}: ${stop.arrive}-${stop.leave} falls outside the date window ${sl.start}-${sl.end}`);
      const hours = coversWindow(venue.timetable, date.date, a, l);
      if (hours.status === 'closed') errors.push(`${venue.name}: ${hours.reason}`);
      if (venue.outdoor && sl.sunset && l > parseHHMM(sl.sunset) + 10) {
        errors.push(`${venue.name}: outdoor stop runs to ${stop.leave}, after sunset (${sl.sunset})`);
      }
      if (hours.status === 'unknown' && !slot.eventDependent) warnings.push(`${venue.name}: no hours listed (outdoor, assumed open); recheck 48h before`);
      if (venue.event) {
        // A real show: be seated before it starts, don't leave before it ends.
        const s0 = parseHHMM(venue.event.start);
        if (a > s0 - 10) errors.push(`${venue.name}: arrives ${stop.arrive}, too late for the ${venue.event.start} show`);
        if (l < s0 + venue.event.durationMin) errors.push(`${venue.name}: leaves ${stop.leave}, before the show ends`);
        const tasks = (date.bookingTasks ?? []).join(' ');
        if (!/ticket/i.test(tasks)) errors.push(`${venue.name}: no booking task to buy show tickets`);
        const copy = `${date.teaser} ${date.clue} ${date.hint ?? ''}`.toLowerCase();
        const core = venue.event.title.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 4)[0];
        if (core && copy.includes(core)) errors.push(`teaser or clue gives away the show ("${core}")`);
      } else if (slot.eventDependent) {
        warnings.push(`${venue.name}: needs a confirmed show that night (listing hours can't prove one)`);
      }
      for (const f of venue.flags) if (!f.startsWith('no hours')) warnings.push(`${venue.name}: ${f}`);

      const limit = sl.travelLimit ?? profile.travel.minutes;
      if (i === 0 && venue.minutesFromHome > limit) {
        errors.push(`${venue.name}: ${venue.minutesFromHome} min from home exceeds the ${limit}-min limit`);
      }
      if (prev) {
        const leg = travelMinutes(prev.venue, venue, profile.travel.mode);
        const gap = a - prev.leave;
        if (leg > MAX_LEG_MIN) errors.push(`leg ${prev.venue.name} -> ${venue.name} is about ${leg} min (max ${MAX_LEG_MIN})`);
        if (gap < leg) errors.push(`only ${gap} min to get from ${prev.venue.name} to ${venue.name}, about ${leg} min needed`);
      }
      if (profile.mode === 'B' && !slot.free && !slot.optionalSpend) {
        errors.push(`${venue.name}: mode B stop is neither free nor optional-spend`);
      }
      if (profile.mode === 'B' && slot.optionalSpend && stop.optionalSpend !== true) {
        warnings.push(`${venue.name}: should be presented as optional spending`);
      }
      stops.push({ ...stop, minutesFromHome: venue.minutesFromHome, name: venue.name, address: venue.address, hoursThatDay: venue.hoursThatDay, mapsUrl: venue.mapsUrl });
      prev = { venue, leave: l };
    });

    // Far-trip accounting uses the venues actually picked, not the candidate pool.
    const farthest = Math.max(0, ...stops.map((x) => x.minutesFromHome ?? 0));
    if (sl.farApproved) { // the planner agreed to this one's longer drive, so it isn't one of the month's far trips
      if (farthest > profile.travel.minutes) warnings.push(`far trip (${farthest} min from home): you said this drive is fine`);
    } else if (farthest > profile.travel.minutes) {
      farCount += 1;
      if (farCount > (profile.travel.farTripsPerMonth ?? 1)) {
        errors.push(`extra far trip (${farthest} min from home) beyond the monthly allowance: needs the planner's approval`);
      } else {
        warnings.push(`far trip (${farthest} min from home): this season's one longer outing`);
      }
    }
    // Puzzle checks: the answer must not leak in the clue or teaser.
    const ans = (date.keyword ?? '').toLowerCase();
    if (ans.length >= 3 && new RegExp(`\\b${ans}\\b`, 'i').test(`${date.teaser} ${date.clue}`)) {
      errors.push(`the answer "${date.keyword}" appears in the teaser or clue`);
    }
    if (!date.hint) warnings.push('no easier hint provided (needed to switch difficulty down)');
    if (profile.mode === 'B' && (date.bookingTasks ?? []).length > 0) {
      errors.push(`mode B date has booking tasks: ${date.bookingTasks.join('; ')}`);
    }

    // Cryptic check: teaser and clue must not name a venue.
    for (const field of ['teaser', 'clue']) {
      const text = (date[field] ?? '').toLowerCase();
      for (const n of allNames) {
        const core = n.toLowerCase().split(/[-–|(]/)[0].trim();
        if (core.length >= 5 && text.includes(core)) errors.push(`${field} names a venue ("${n}")`);
      }
    }
    if (!/^[A-Z]+$/.test(date.keyword ?? '')) errors.push(`keyword "${date.keyword}" must be one uppercase word`);
    const copy = [date.teaser, date.clue, ...(date.stops ?? []).map((x) => x.whatToDo), ...(date.challenges ?? []).map((c) => c.text)].join(' ');
    if (!(profile.spendOn ?? []).includes('drinks') && /\b(alcohol|alcoholic|booze|boozy|wine|beer|cocktails?|margaritas?|sangria|mimosas?|tequila|vodka|whiske?y|liquor|tipsy|drunk|drinking game|happy hour|bar crawl)\b/i.test(copy)) {
      errors.push('mentions alcohol or drinking');
    }
    if (profile.vibe === 'friends' && /\b(kiss(es|ing)?|romance|romantic|flirt\w*|cuddl\w*|snuggl\w*|smooch\w*|hold(ing)? hands|hand in hand|date night|lovers?|sweetheart|your partner)\b/i.test(copy)) {
      errors.push('friends season uses romantic language');
    }
    errors.push(...familyCopyProblems(profile, `${copy} ${date.hint ?? ''}`));
    if (endsTooLate(profile, sl.end)) errors.push(`ends too late for the youngest: finish by ${latestEnd(profile)}`);
    const all = date.challenges ?? [];
    const bonusKeys = new Set((sl?.bonus ?? []).map((b) => b.key));
    for (const c of all) if (c.bonusKey && !bonusKeys.has(c.bonusKey)) { errors.push(`bonus challenge uses unknown spot "${c.bonusKey}"`); }
    const ch = all.filter((c) => !c.bonusKey && !c.game); // the theme's own game is added by the app
    if (ch.length < 2 || ch.length > 4) errors.push(`${ch.length} challenges (want 2-4)`);
    if (all.filter((c) => c.bonusKey).length > 2) errors.push('more than 2 bonus challenges');
    for (const c of all) if (!(c.points >= 2 && c.points <= 10)) errors.push(`challenge points ${c.points} out of range`);
    const missing = [...bonusKeys].filter((k) => !all.some((c) => c.bonusKey === k));
    if (missing.length) warnings.push(`bonus spots without a challenge: ${missing.join(', ')}`);

    results.push({ date: date.date, template: date.template, ok: errors.length === 0, errors, warnings, stops, draft: date });
  }

  // Personal keywords: at least one should appear somewhere in the season's puzzles.
  const kws = (profile.keywords ?? []).map((k) => k.toLowerCase());
  if (kws.length) {
    const all = JSON.stringify(draft).toLowerCase();
    const used = kws.filter((k) => all.includes(k));
    if (used.length === 0 && results.length) results[0].warnings.push('none of the couple\'s keywords were used in the puzzles');
  }
  // Any shortlist date the draft skipped?
  for (const d of shortlist.dates) {
    if (d.template && !(draft.dates ?? []).some((x) => x.date === d.date)) {
      results.push({ date: d.date, ok: false, errors: ['draft skipped this date'], warnings: [], stops: [] });
    }
    if (!d.template) {
      results.push({ date: d.date, ok: false, errors: [d.error], warnings: [], stops: [] });
    }
  }
  return results.sort((a, b) => a.date.localeCompare(b.date));
}
