// Put plans back from the daily copies. Prints ids, days and counts, never what's in a plan. See docs/BACKUPS.md
//   node scripts/restore-plans.mjs                         what would come back (changes nothing)
//   node scripts/restore-plans.mjs --write                 restore every plan missing from the live site
//   node scripts/restore-plans.mjs --id <id> --day <day> --replace --write    roll one plan back to a day
import { parseArgs } from 'node:util';

const { values: o } = parseArgs({ options: { write: { type: 'boolean' }, replace: { type: 'boolean' }, id: { type: 'string' }, day: { type: 'string' } } });
const stop = (msg) => { console.error(msg); process.exit(1); };
for (const k of ['BLOB_READ_WRITE_TOKEN', 'BACKUP_BLOB_READ_WRITE_TOKEN']) if (!process.env[k]) stop(`Set ${k} first.`);
if (o.replace && !o.id) stop('--replace needs --id: it overwrites a live plan.');

const { store } = await import('../lib/store.js');
const { vault, restorePlan } = await import('../lib/backup.js');
const { list } = await import('@vercel/blob');

const photosOf = async (id) => {
  const found = new Set(); let cursor;
  do {
    const page = await list({ prefix: `memories/${id}/`, cursor, limit: 1000 });
    for (const b of page.blobs) found.add(b.pathname);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return found;
};

const live = new Set(await store.ids());
const copies = await vault.copies();
if (o.id && !copies.has(o.id)) stop('No copy of that plan.');
let n = 0;
for (const [id, days] of copies) {
  if (o.id && id !== o.id) continue;
  if (live.has(id) && !o.replace) { if (o.id) stop('That plan is live. Add --replace to overwrite it.'); continue; }
  const pick = o.day ? days.find((d) => d.day === o.day) : days.at(-1);
  if (!pick) { console.log(`${id}  no copy from ${o.day}. There are: ${days.map((d) => d.day).join(', ')}`); continue; }
  if (o.write) {
    const copy = await vault.get(id, pick.day);
    if (!copy) stop(`${id}  the copy from ${pick.day} could not be read.`);
    await restorePlan(copy, store, await photosOf(id));
  }
  n++;
  console.log(`${id}  ${o.write ? 'restored from' : 'would come back from'} ${pick.day}`);
}
console.log(`${n} of ${copies.size} backed-up plans ${o.write ? 'restored' : 'to restore. Add --write to do it'}.`);
