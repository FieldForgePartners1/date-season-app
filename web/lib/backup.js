// A daily copy of every plan, kept in a second private Blob store (BACKUP_BLOB_READ_WRITE_TOKEN) as
// plans/<id>/<day>.json. Three promises, in this order:
// 1. Deleting a plan deletes its copies too, first. If the copies can't be deleted, nothing is.
// 2. Photos are not backed up, and neither are their captions. A copy only remembers where each photo was, so a
//    restored plan finds the photos that still exist and never brings back one that was deleted.
// 3. A copy expires by itself about two weeks after it was made, even if this code never runs again.
// Never log a plan here: counts only. How to restore: docs/BACKUPS.md
import { isDeepStrictEqual } from 'node:util';
import { store } from './store.js';
import { notifyDeveloper } from './mail.js';

export const KEEP_DAYS = 14;
const AT_ONCE = 8;

export function blobVault(token) {
  let lib;
  const blob = async () => (lib ??= await import('@vercel/blob'));
  const list = async (prefix) => {
    const found = []; let cursor;
    do {
      const page = await (await blob()).list({ token, prefix, cursor, limit: 1000 });
      found.push(...page.blobs);
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return found;
  };
  return {
    async put(id, day, doc) {
      await (await blob()).put(`plans/${id}/${day}.json`, JSON.stringify(doc), { token, access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'application/json', cacheControlMaxAge: 60, ttlDays: KEEP_DAYS });
    },
    async get(id, day) {
      const r = await (await blob()).get(`plans/${id}/${day}.json`, { token, access: 'private', useCache: false });
      return r?.statusCode === 200 ? JSON.parse(await new Response(r.stream).text()) : null;
    },
    // Every copy there is: Map of plan id -> [{ day, at }], oldest first.
    async copies() {
      const all = new Map();
      for (const b of await list('plans/')) {
        const [, id, file] = b.pathname.split('/');
        all.set(id, [...(all.get(id) ?? []), { day: file.replace(/\.json$/, ''), at: new Date(b.uploadedAt).toISOString() }]);
      }
      for (const c of all.values()) c.sort((a, b) => a.day.localeCompare(b.day));
      return all;
    },
    async remove(id) {
      const paths = (await list(`plans/${id}/`)).map((b) => b.pathname);
      if (paths.length) await (await blob()).del(paths, { token });
    },
  };
}

export const vault = process.env.BACKUP_BLOB_READ_WRITE_TOKEN ? blobVault(process.env.BACKUP_BLOB_READ_WRITE_TOKEN) : null;

// What goes in a copy: the plan, minus captions and "share with the team" choices.
export function forBackup(season) {
  if (!season.memories) return season;
  return { ...season, memories: season.memories.map((m) => ({ ...m, caption: '', shareWithTeam: false })) };
}

// The indexes a plan is found by, rebuilt from the plan itself. Keep in step with the store.flag() calls.
export function flagsFor(s) {
  return ['signups',
    ...(s.push?.subs?.length || s.push?.plannerSubs?.length ? ['push'] : []),
    ...(s.planPick ? ['plans'] : []),
    ...(s.feedback?.length ? ['feedback'] : []),
    ...(s.feedback?.some((f) => f.quote?.approved) ? ['quotes'] : []),
    ...new Set((s.emailLinks ?? []).map((e) => `email-${e.hash}`)),
    ...new Set((s.accounts ?? []).map((a) => `acct-${a.hash}`))];
}

// Put a copy back. `photos` is the set of photo files that still exist for this plan.
export async function restorePlan(copy, db, photos = new Set()) {
  const season = copy.memories ? { ...copy, memories: copy.memories.filter((m) => photos.has(m.pathname)) } : copy;
  await db.put(season);
  for (const name of flagsFor(season)) await db.flag(name, season.id);
  return season;
}

// A store that lives only in memory, for practice restores.
export function memoryStore() {
  const plans = new Map(), flags = new Map();
  return {
    async put(s) { plans.set(s.id, JSON.stringify(s)); return s; },
    async get(id) { return plans.has(id) ? JSON.parse(plans.get(id)) : null; },
    async byToken(field, t) { return [...plans.values()].map((p) => JSON.parse(p)).find((s) => s[field] === t) ?? null; },
    async flag(name, id) { flags.set(name, (flags.get(name) ?? new Set()).add(id)); },
    async flagged(name) { return [...(flags.get(name) ?? [])]; },
    async ids() { return [...plans.keys()]; },
  };
}

// Read the copy back, restore it to memory, and open it through both private links.
async function practiceRestore(season, day, v) {
  const copy = await v.get(season.id, day);
  if (!copy) return false;
  const db = memoryStore();
  await restorePlan(copy, db, new Set((season.memories ?? []).map((m) => m.pathname)));
  const want = JSON.parse(JSON.stringify(forBackup(season)));
  for (const field of ['plannerToken', 'coupleToken']) if (!isDeepStrictEqual(await db.byToken(field, season[field]), want)) return false;
  return true;
}

export async function backUpPlans({ now = new Date(), db = store, v = vault } = {}) {
  const day = now.toISOString().slice(0, 10);
  const report = { plans: 0, copied: 0, restored: 0, errors: 0, missing: 0 };
  const ids = await db.ids(); // before the copies are listed, so a plan deleted in between isn't reported missing
  report.plans = ids.length;
  const queue = [...ids];
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let id; (id = queue.shift());) {
      try {
        const season = await db.get(id);
        if (!season) continue; // deleted since the list was made
        await v.put(id, day, forBackup(season));
        if (!(await db.get(id))) { await v.remove(id); continue; } // deleted while it was being copied
        report.copied++;
        if (await practiceRestore(season, day, v)) report.restored++;
        else if (await db.get(id)) report.errors++;
      } catch (e) { report.errors++; console.error('backup', e?.name ?? 'Error'); }
    }
  }));
  // Copies without a plan mean the plan was lost, not deleted: deleting a plan removes its copies first.
  const live = new Set(ids);
  for (const id of (await v.copies()).keys()) if (!live.has(id) && !(await db.get(id))) report.missing++;
  return report;
}

export async function alertIfWrong(report, notify = notifyDeveloper) {
  if (!report.error && !report.errors && !report.missing) return false;
  await notify('Plan backup needs a look', [
    report.error ? `The backup did not run: ${report.error}` : `${report.copied} of ${report.plans} plans copied. ${report.errors} failed.`,
    report.missing ? `${report.missing} plans have a copy but are gone from the live site. Nobody deleted them from their plan page. Copies expire ${KEEP_DAYS} days after they were made, so restore soon: docs/BACKUPS.md` : '',
  ].filter(Boolean).join('\n'));
  return true;
}

// For the team page.
export async function backupStatus(v = vault) {
  if (!v) return { on: false };
  const all = [...(await v.copies()).values()];
  return { on: true, plans: all.length, last: all.flat().reduce((max, c) => (c.at > max ? c.at : max), '') || null };
}
