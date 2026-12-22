// Pilot quotes for the homepage: only feedback the writer ticked "you can quote me" on,
// AND the developer approved on /team. Words are shown exactly as written.
import { store } from './store.js';

let cache = { at: 0, items: [] };

export async function approvedQuotes() {
  if (Date.now() - cache.at < 5 * 60e3) return cache.items;
  try {
    const ids = await store.flagged('quotes');
    const seasons = (await Promise.all(ids.map((id) => store.get(id).catch(() => null)))).filter(Boolean);
    const items = seasons.flatMap((s) => (s.feedback ?? []).filter((f) => f.quote?.ok && f.quote?.approved && f.text)
      .map((f) => ({ quote: f.text, who: f.quote.name || 'A pilot couple', where: f.quote.town || '', month: new Date(f.at).toLocaleString('en-US', { month: 'short', year: 'numeric' }), at: f.at })))
      .sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);
    cache = { at: Date.now(), items };
    return items;
  } catch { return cache.items; }
}

// Developer approves or pulls a quote (by the feedback's timestamp, which is unique per plan).
export async function setQuoteApproval(sid, at, approved) {
  const s = await store.get(sid);
  const f = s?.feedback?.find((x) => x.at === at && x.quote?.ok);
  if (!f) return { ok: false, error: 'Not found.' };
  f.quote.approved = !!approved;
  await store.put(s);
  if (s.feedback.some((x) => x.quote?.approved)) await store.flag('quotes', sid); else await store.unflag?.('quotes', sid);
  cache.at = 0;
  return { ok: true };
}
