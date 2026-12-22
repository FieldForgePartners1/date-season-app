#!/usr/bin/env node
// Usage: npm run validate -- profiles/woodlands.json [more...]
// Reads out/<id>/draft.json (the model's raw reply), checks it, writes out/<id>/report.md.
// Prints the gate number: share of dates that pass every check.

import { readFileSync, writeFileSync } from 'node:fs';
import { validateSeason } from '../src/validate.js';
import { seasonIcs } from '../src/ics.js';
import { fmt, parseHHMM } from '../src/hours.js';

const files = process.argv.slice(2);
let total = 0;
let passed = 0;
const summary = [];

for (const f of files) {
  const profile = JSON.parse(readFileSync(f, 'utf8'));
  const dir = `out/${profile.id}`;
  const shortlist = JSON.parse(readFileSync(`${dir}/shortlist.json`, 'utf8'));
  const raw = readFileSync(`${dir}/draft.json`, 'utf8');
  let draft;
  try {
    draft = extractJson(raw);
  } catch (e) {
    console.log(`${profile.id}: draft is not valid JSON (${e.message})`);
    summary.push(`| ${profile.label} | 0 of ${shortlist.dates.length} | draft was not valid JSON |`);
    total += shortlist.dates.length;
    continue;
  }
  if (draft.shortlistVersion !== shortlist.version) {
    const why = draft.shortlistVersion ? `built from shortlist ${draft.shortlistVersion}, current is ${shortlist.version}` : 'not tied to a shortlist version';
    console.log(`${profile.id}: draft ${why}: venue keys may point at different places. Regenerate.`);
    summary.push(`| ${profile.label} | 0 of ${shortlist.dates.length} | stale draft (${why}) |`);
    total += shortlist.dates.length;
    continue;
  }
  const results = validateSeason(profile, shortlist, draft);
  const ok = results.filter((r) => r.ok).length;
  total += results.length;
  passed += ok;
  summary.push(`| ${profile.label} | ${ok} of ${results.length} | ${results.flatMap((r) => r.errors).length} errors, ${results.flatMap((r) => r.warnings).length} warnings |`);
  writeFileSync(`${dir}/report.md`, report(profile, draft, results));
  // Calendar holds: only validated dates go on calendars.
  writeFileSync(`${dir}/season-couple.ics`, seasonIcs(profile, shortlist, draft, results, 'couple'));
  if (profile.mode === 'A') writeFileSync(`${dir}/season-planner.ics`, seasonIcs(profile, shortlist, draft, results, 'planner'));
  console.log(`${profile.id}: ${ok}/${results.length} dates pass`);
}

const pct = total ? Math.round((passed / total) * 100) : 0;
console.log(`\nGATE: ${passed}/${total} dates pass (${pct}%). Bar: 90%.`);
writeFileSync('out/GATE.md', `# Engine gate\n\n${passed} of ${total} dates pass every automated check (${pct}%). The bar is 90%.\n\n| Profile | Dates passing | Issues |\n| --- | --- | --- |\n${summary.join('\n')}\n\nAutomated checks are necessary, not sufficient: each passing date still needs a human "would we actually do this?" read.\n`);

function extractJson(raw) {
  const s = raw.trim();
  const start = s.indexOf('{');
  const end = s.lastIndexOf('}');
  if (start < 0 || end < 0) throw new Error('no JSON object found');
  return JSON.parse(s.slice(start, end + 1));
}

function report(profile, draft, results) {
  const t = (hhmm) => fmt(parseHHMM(hhmm));
  let md = `# ${profile.label}: "${draft.title ?? 'untitled'}"\n\n`;
  md += `Mode ${profile.mode}, theme ${profile.theme}, spice ${profile.spice}, travel limit ${profile.travel.minutes} min by ${profile.travel.mode}.\n\n`;
  if (draft.opener) md += `**Opener** (keyword ${draft.opener.keyword}): ${draft.opener.teaser}\n\n`;
  for (const r of results) {
    md += `## ${r.date} ${r.ok ? 'PASS' : 'FAIL'}${r.template ? `: ${r.template}` : ''}\n\n`;
    if (r.draft) {
      md += `- **Teaser:** ${r.draft.teaser}\n- **Clue:** ${r.draft.clue} (answer: ${r.draft.clueAnswer}, keyword: ${r.draft.keyword})\n`;
    }
    for (const s of r.stops) {
      md += `- ${t(s.arrive)}-${t(s.leave)} **${s.name}**, ${s.address} (open ${s.hoursThatDay}). ${s.whatToDo}${s.optionalSpend ? ' *(optional spending)*' : ''}\n`;
    }
    if (r.draft?.challenges?.length) md += `- **Challenges:** ${r.draft.challenges.map((c) => `${c.text} (${c.points} pts)`).join('; ')}\n`;
    if (r.draft?.bookingTasks?.length) md += `- **Planner books:** ${r.draft.bookingTasks.join('; ')}\n`;
    for (const e of r.errors) md += `- ERROR: ${e}\n`;
    for (const w of r.warnings) md += `- Warning: ${w}\n`;
    md += '\n';
  }
  if (draft.finale) md += `## Finale\n\n${draft.finale.text}\n\n**Next season teaser:** ${draft.finale.nextSeasonTeaser}\n`;
  return md;
}
