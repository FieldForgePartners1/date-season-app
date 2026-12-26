// Memories (photos and videos the couple takes on their dates) and feedback about the app.
// Files live in the private Blob store under memories/<seasonId>/. Nobody gets a public URL: every view goes
// through /api/m/<token>/<id>, which checks the couple's or the planner's link. The team only ever sees a
// memory the couple chose to share with it, and the feedback they wrote.
import { randomBytes } from 'node:crypto';
import { mkdir, writeFile, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { store } from './store.js';
import { notifyDeveloper } from './mail.js';
import { hasMinors } from '@date-season/engine/family';

export const MAX_MEMORIES = 40;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'image/gif'];
export const VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/webm'];
export const MAX_IMAGE = 25 * 1024 * 1024;
export const MAX_VIDEO = 250 * 1024 * 1024;
export const usingBlob = () => !!process.env.BLOB_READ_WRITE_TOKEN;
const LOCAL_DIR = path.join(process.cwd(), '.data', 'uploads');

export const prefixFor = (season) => `memories/${season.id}/`;
export const kindOf = (type) => (IMAGE_TYPES.includes(type) ? 'photo' : VIDEO_TYPES.includes(type) ? 'video' : null);
const clip = (s, n) => String(s ?? '').trim().slice(0, n);

// What may be uploaded next, or why not.
export function uploadRules(season) {
  if (season.status !== 'live') return { ok: false, error: 'Uploads open once the season is shared.' };
  if ((season.memories ?? []).length >= MAX_MEMORIES) return { ok: false, error: `This season already has ${MAX_MEMORIES} memories.` };
  return { ok: true, allowedContentTypes: [...IMAGE_TYPES, ...VIDEO_TYPES], maximumSizeInBytes: MAX_VIDEO };
}

// Record an uploaded file. `info` = { pathname, contentType, size } as the store reports it (never trusted from the browser).
export async function addMemory(season, info, meta = {}) {
  const rules = uploadRules(season);
  if (!rules.ok) return rules;
  if (!info?.pathname?.startsWith(prefixFor(season))) return { ok: false, error: 'That file does not belong to this season.' };
  const kind = kindOf(info.contentType);
  if (!kind) return { ok: false, error: 'Photos and videos only.' };
  if (info.size > (kind === 'photo' ? MAX_IMAGE : MAX_VIDEO)) return { ok: false, error: kind === 'photo' ? 'Photos up to 25 MB.' : 'Videos up to 250 MB.' };
  season.memories ??= [];
  if (season.memories.some((m) => m.pathname === info.pathname)) return { ok: true, memory: season.memories.find((m) => m.pathname === info.pathname) };
  const date = (season.draft?.dates ?? []).some((d) => d.date === meta.date) ? meta.date : null;
  const d = date && season.draft.dates.find((x) => x.date === date);
  const ci = Number.isInteger(meta.challenge) && d?.challenges?.[meta.challenge] ? meta.challenge : null;
  const memory = {
    id: randomBytes(6).toString('base64url'), pathname: info.pathname, kind, contentType: info.contentType, size: info.size,
    date, challenge: ci, caption: clip(meta.caption, 200), shareWithTeam: !!meta.shareWithTeam && !hasMinors(season.profile), at: new Date().toISOString(),
  };
  season.memories.push(memory);
  // A photo or video for a capture challenge is the proof: tick it off once the date is unlocked.
  if (ci !== null && season.progress?.unlocked?.[date]) season.progress.challenges[`${date}:${ci}`] = true;
  await store.put(season);
  if (memory.shareWithTeam) await store.flag('feedback', season.id);
  return { ok: true, memory };
}

export async function removeMemory(season, id) {
  const m = (season.memories ?? []).find((x) => x.id === id);
  if (!m) return false;
  season.memories = season.memories.filter((x) => x.id !== id);
  await store.put(season);
  try {
    if (usingBlob()) { const { del } = await import('@vercel/blob'); await del(m.pathname); }
  } catch { /* the record is gone; an orphaned file is harmless and private */ }
  return true;
}

export async function setShare(season, id, share) {
  const m = (season.memories ?? []).find((x) => x.id === id);
  if (!m) return false;
  if (share && hasMinors(season.profile)) return false; // photos of kids stay with the family
  m.shareWithTeam = !!share;
  await store.put(season);
  if (share) await store.flag('feedback', season.id);
  return true;
}

export const memoriesView = (season, token) => (season.memories ?? []).map((m) => ({
  id: m.id, kind: m.kind, date: m.date, challenge: m.challenge, caption: m.caption, shareWithTeam: m.shareWithTeam, at: m.at,
  src: `/api/m/${token}/${m.id}`,
}));

// Local development without Blob: files go to .data/uploads.
export async function saveLocal(season, file) {
  const ext = (file.name?.match(/\.[a-z0-9]{2,5}$/i)?.[0] ?? '').toLowerCase();
  const pathname = `${prefixFor(season)}${randomBytes(8).toString('hex')}${ext}`;
  const full = path.join(LOCAL_DIR, pathname);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, Buffer.from(await file.arrayBuffer()));
  return { pathname, contentType: file.type, size: file.size };
}

export async function readLocal(pathname) {
  const full = path.join(LOCAL_DIR, pathname);
  if (!full.startsWith(LOCAL_DIR)) return null;
  try { await stat(full); return await readFile(full); } catch { return null; }
}

// ---------- feedback ----------
export async function addFeedback(season, from, input = {}) {
  const rating = Number(input.rating);
  const text = clip(input.text, 2000);
  const fix = clip(input.fix, 1000); // private: never quoted
  if (!(rating >= 1 && rating <= 5) && !text && !fix) return { ok: false, error: 'Pick a rating or write a line.' };
  season.feedback ??= [];
  if (season.feedback.length >= 100) return { ok: false, error: 'Thanks! We have plenty from you for now.' };
  const kind = ['bug', 'idea', 'confusing', 'praise', 'other'].includes(input.kind) ? input.kind : 'other';
  // "You can quote me": only with words to quote, and it still needs the developer's OK before it shows anywhere.
  const quote = input.quote?.ok && text && !(from !== 'planner' && hasMinors(season.profile)) ? { ok: true, approved: false, name: clip(input.quote.name, 40) || null, town: clip(input.quote.town, 60) || null } : undefined;
  season.feedback.push({ at: new Date().toISOString(), from, kind, page: clip(input.page, 80) || null, rating: rating >= 1 && rating <= 5 ? rating : null, text, ...(fix && { fix }), ...(quote && { quote }) });
  await store.put(season);
  await store.flag('feedback', season.id);
  // Email the developer (toast@...) so pilot notes don't sit unread. Never blocks or fails the user.
  const f = season.feedback.at(-1);
  const site = process.env.SITE_URL || 'https://mallowdates.com';
  await notifyDeveloper(
    `${f.rating ? '♥'.repeat(f.rating) + ' ' : ''}${{ bug: 'Something broke', idea: 'Idea', confusing: 'Confusing', praise: 'Loved it' }[kind] ?? 'Note'} from the ${from}`,
    [`Plan: ${season.draft?.title ?? '(still planning)'} · ${season.profile?.home?.label ?? ''}`,
      f.page ? `Page: ${f.page}` : '', f.rating ? `Rating: ${f.rating}/5` : '', '', f.text || '(no words)', '',
      f.quote ? `They said you CAN quote them${f.quote.name ? ` as "${f.quote.name}"` : ''}. Approve it on the team page.` : '',
      `Team inbox: ${site}/team?key=YOUR_TEAM_KEY`].filter((x, i) => x !== '' || i === 3 || i === 5).join('\n'),
  );
  return { ok: true };
}

// For the team page: feedback, plus only the memories a couple chose to share.
export async function teamInbox() {
  const ids = await store.flagged('feedback');
  const seasons = (await Promise.all(ids.map((id) => store.get(id).catch(() => null)))).filter(Boolean);
  return seasons.map((s) => ({
    id: s.id, title: s.draft?.title ?? '(untitled)', status: s.status, theme: s.profile?.theme, area: s.profile?.home?.label ?? null,
    feedback: s.feedback ?? [],
    shared: (s.memories ?? []).filter((m) => m.shareWithTeam).map((m) => ({ id: m.id, kind: m.kind, caption: m.caption, at: m.at })),
  })).sort((a, b) => (b.feedback.at(-1)?.at ?? '').localeCompare(a.feedback.at(-1)?.at ?? ''));
}

// For the team page: who the buyer is, across every season signed up (pilot research).
// Pricing test: which plan pilot planners say they'd pick, and how many dates they actually planned.
export async function planStats() {
  const ids = await store.flagged('plans');
  const seasons = (await Promise.all(ids.map((id) => store.get(id).catch(() => null)))).filter((s) => s?.planPick);
  const picks = seasons.reduce((m, s) => { m[s.planPick.plan] = (m[s.planPick.plan] ?? 0) + 1; return m; }, {});
  return { total: seasons.length, picks };
}
export async function signupStats() {
  const ids = await store.flagged('signups');
  const seasons = (await Promise.all(ids.map((id) => store.get(id).catch(() => null)))).filter(Boolean);
  const count = (pick) => seasons.reduce((m, s) => { const k = pick(s) ?? 'no answer'; m[k] = (m[k] ?? 0) + 1; return m; }, {});
  return { total: seasons.length, buyer: count((s) => s.profile?.buyer), mode: count((s) => (s.profile?.mode === 'B' ? 'both surprised' : s.kept ? 'one plans, keeps it private' : 'one plans')), vibe: count((s) => s.profile?.vibe) };
}
