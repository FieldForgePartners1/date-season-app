#!/usr/bin/env node
// Usage: npm run shortlist -- profiles/woodlands.json [more profiles...]
// Writes out/<id>/shortlist.json and out/<id>/request.json (system + user prompt).

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { buildShortlist } from '../src/shortlist.js';
import { SYSTEM, userMessage } from '../src/prompt.js';
import { costSoFar } from '../src/dfs.js';

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error('Usage: npm run shortlist -- profiles/<name>.json ...');
  process.exit(1);
}

for (const f of files) {
  const profile = JSON.parse(readFileSync(f, 'utf8'));
  console.log(`\n== ${profile.label} (${profile.id}), mode ${profile.mode}`);
  const sl = await buildShortlist(profile, console.log);
  const dir = `out/${profile.id}`;
  mkdirSync(dir, { recursive: true });
  // Version = hash of the key -> venue mapping. A draft records the version it was built from;
  // the validator refuses a draft whose keys now point at different venues.
  const mapping = sl.dates.map((d) => (d.slots ?? []).map((x) => x.candidates.map((c) => `${c.key}=${c.venueId}`)));
  sl.version = createHash('sha1').update(JSON.stringify(mapping)).digest('hex').slice(0, 12);
  writeFileSync(`${dir}/shortlist.json`, JSON.stringify(sl, null, 1));
  writeFileSync(`${dir}/request.json`, JSON.stringify({ system: SYSTEM, user: userMessage(profile, sl) }, null, 1));
  for (const d of sl.dates) {
    const pools = d.slots ? d.slots.map((s) => `${s.role}: ${s.candidates.length}`).join(', ') : d.error;
    console.log(`  ${d.date} ${d.start}-${d.end}  ${d.template ?? 'NONE'}  [${pools}]`);
  }
  console.log('  rejected:', JSON.stringify(sl.rejected));
}
console.log(`\nDataForSEO spend this run: $${costSoFar()} (cached calls are free)`);
