// Guess-offs made for one plan: for each date, one question about their area and one about that calendar
// day in history. The clue writer only phrases them. Every answer has to survive, in order:
//   1. it comes from the text of a Wikipedia article we fetched, which it must quote word for word;
//   2. code finds that quote in the article and that number in the quote;
//   3. a second read, shown the question and the quote but not the answer, comes back with the same number.
// Anything that fails is dropped, and the date falls back to lib/guessoff.js. Never throws: a plan must not
// wait on, or fail because of, a trivia question.
import { createHash } from 'node:crypto';
import { alexandria } from '@date-season/engine/firecrawl';

// One article is 1 Firecrawl credit. Cached, so plans on the same server share them.
export async function readArticle(name) {
  const [a] = await alexandria('wikipedia', 'articles/lookup', { name, project: 'enwiki', fields: ['name', 'url', 'article_body.wikitext'] }) ?? [];
  return a?.article_body?.wikitext ? { title: a.name, url: a.url, text: a.article_body.wikitext } : null;
}

export function plainText(wikitext) {
  let s = wikitext.replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[^>]*\/>/g, '').replace(/<ref[\s\S]*?<\/ref>/g, '')
    .replace(/\{\{(?:convert|cvt)\|([\d.,]+)\|([^|}]+)[^{}]*\}\}/gi, '$1 $2');
  for (let i = 0; i < 6 && /\{\{/.test(s); i++) s = s.replace(/\{\{[^{}]*\}\}/g, '');
  s = s.replace(/\{\|[\s\S]*?\n\|\}/g, '');
  for (let i = 0; i < 3; i++) s = s.replace(/\[\[(?:File|Image|Category):(?:[^[\]]|\[\[[^\]]*\]\])*\]\]/gi, '');
  return s.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/\[https?:\S+ ?([^\]]*)\]/g, '$1').replace(/'{2,}/g, '')
    .replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&ndash;/g, '–').replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n').trim();
}

// Never about money, drink, weapons, crime, disasters or anyone dying. This is a night out.
const GRIM = /\b(kill\w*|dead|dies|died|death\w*|wars?|warfare|battle\w*|massacre\w*|earthquake\w*|tsunami|crash\w*|murder\w*|bomb\w*|attack\w*|execut\w*|assassin\w*|slave\w*|enslaved|genocide|hurricane\w*|tornado\w*|flood\w*|prison\w*|shoot\w*|shot|guns?|rifles?|weapons?|army|armies|military|troops|invad\w*|invasion|terror\w*|explo[ds]\w*|fires?|burn\w*|victims?|hostages?|hijack\w*|rape\w*|suicide\w*|epidemic|pandemic|lynch\w*|coup|impeach\w*|nazi\w*|racial\w*|segregat\w*|nuclear|missile\w*|riots?|arrest\w*|convict\w*|abort\w*|robber\w*|theft|stolen|tortur\w*|deport\w*|storms?|sank|sinks?|collid\w*|collaps\w*)\b/i;
const NOT_OURS = /\$|€|£|\b(dollars?|cost|costs|price[sd]?|paid|worth|income|salary|money|million|billion|beer|wine|whiskey|brewer\w*|brewed|bars?|saloon|distiller\w*|alcohol\w*|population|census|residents|households|median|per capita|as of|currently|percent|estimated?|approximately|about|around|roughly|nearly|over \d+|more than|up to|at least)\b/i;
// The dates are in the US, so a question or fact in metric units is dropped and another takes its place.
const METRIC = /\b(kilomet(?:er|re)s?|(?:centi|milli)?met(?:er|re)s?|kilo(?:gram)?s?|(?:milli)?grams?|tonnes?|metric|hectares?|(?:milli)?lit(?:er|re)s?|celsius|centigrade|km|kph|cm|mm|kg|km²)\b|°\s?C\b/i;
const cleanLine = (l) => !GRIM.test(l) && !NOT_OURS.test(l);

const SKIP = /^(demographics|references|external links|see also|further reading|notes|crime|government|politics|climate|media|notable people|bibliography)/i;
// The lines of a town's article that hold a number and nothing off limits.
export function areaLines(text) {
  const out = [];
  let skip = false;
  for (const line of text.split('\n')) {
    const h = line.match(/^(=+)\s*(.*?)\s*=+$/);
    if (h) { if (h[1].length === 2) skip = SKIP.test(h[2]); continue; }
    if (skip || /^([|!{*#:]|(File|Image):)/.test(line)) continue;
    for (const s of line.split(/(?<=[a-z)”"][.!?]) (?=[A-Z])/)) if (s.length > 40 && s.length < 400 && /\d/.test(s) && cleanLine(s)) out.push(s.trim());
  }
  return out;
}
// "1895 – The Lumière brothers ..." from a day's Events list.
export function dayLines(text) {
  const events = text.split(/^==\s*Events\s*==\s*$/m)[1]?.split(/^==\s*Births/m)[0] ?? '';
  return events.split('\n').map((l) => l.replace(/^\*+\s*/, '').trim()).filter((l) => /^1[6-9]\d\d – |^20\d\d – /.test(l) && l.length < 320 && cleanLine(l));
}

const SYSTEM = `You write "guess-off" questions: two or more people out together each guess a number, and the closest wins. Fun, curious, never dry, fine for any age.
You get SOURCES: lines from Wikipedia. Use nothing else, not even things you are sure of.
Rules:
- The answer is one whole number that appears in the quote. "quote" is copied from one source line word for word, long enough to prove the answer.
- The question must have one clear answer that can't change with time. Never ask about populations, records, rankings, "how many now" or anything approximate.
- The question must stand on its own: say what the thing is, in plain words. Never put the answer, or a hint to it, in the question.
- "unit" is "year" for years, otherwise a short plural noun or "feet", "miles", "acres".
- US units only: feet, inches, miles, acres, pounds, gallons, °F. If the source gives a size only in metric units, ask about something else. Never convert.
- Never about money, alcohol, weapons, crime, politics, religion, disasters, illness or anyone dying. US English. Under 140 characters.
- area questions: about places, buildings, parks, names and history that locals would half know. Pick the most surprising ones, each about something different. Prefer amounts and sizes to years when the source has them.
- day questions: what happened on that date in another year. Begin with "On this day" and ask what year. Pick things most Americans have heard of: inventions, movies, music, space, sports, firsts. Skip anything obscure.
Reply with ONLY JSON: {"area":[{"q":string,"unit":string,"answer":number,"quote":string}],"day":[{"date":"YYYY-MM-DD","q":string,"unit":"year","answer":number,"quote":string}]}`;

const NEARBY = `Name 6 real places near a town that people who live there would know: landmarks, stadiums, bridges, museums, zoos, parks, theaters, famous buildings, within about an hour's drive. Each must have its own English Wikipedia article. Nothing tied to crime, war, religion or a disaster.
Reply with ONLY a JSON array of 6 exact Wikipedia article titles.`;

const CHECK = `You check trivia. For each item you get a question and a quote from a source. Using only the quote, work out the answer.
Reply with ONLY a JSON array, one entry per item in order: {"n": number} with the answer, or {"n": null} if the quote does not settle it, the question is ambiguous or could have more than one right answer, the answer could change with time, or the question gives the answer away.`;

const parse = (raw) => { const a = raw.search(/[[{]/), b = Math.max(raw.lastIndexOf('}'), raw.lastIndexOf(']')); return JSON.parse(raw.slice(a, b + 1)); };
const flat = (s) => String(s ?? '').toLowerCase().replace(/[“”"'’‘]/g, '').replace(/[–—-]/g, '-').replace(/\s+/g, ' ').trim();
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const holds = (text, n) => {
  const t = text.toLowerCase();
  const forms = [String(n), n.toLocaleString('en-US'), WORDS[n]].filter(Boolean);
  return forms.some((f) => new RegExp(`(?<![\\w.,])${f}(?:st|nd|rd|th)?(?!\\w|[.,]\\d)`).test(t));
};
const STOP = new Set(['the', 'and', 'cafe', 'park', 'bar', 'restaurant', 'grill', 'house', 'center', 'museum', 'theater', 'theatre', 'club', 'shop', 'garden', 'gardens', 'company', 'inn', 'of', 'at']);
// Does this text name a place that might be in the plan? Then it could give a stop away.
export function namesPlace(text, names) {
  const t = ` ${flat(text).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ')} `;
  return names.some((name) => {
    const w = flat(name).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').replace(/^ ?the /, '').trim();
    if (w.split(' ').every((x) => STOP.has(x))) return false;
    return w.length > 3 && t.includes(` ${w} `);
  });
}

// The checks code can make on its own. Returns the clean fact, or null.
export function sound(f, lines, { kind, names = [], avoid = [] }) {
  const q = String(f?.q ?? '').trim(), quote = String(f?.quote ?? '').trim(), unit = String(f?.unit ?? '').trim().toLowerCase(), n = f?.answer;
  if (!Number.isInteger(n) || n < 0 || n > 1e7 || !/\?$/.test(q) || q.length > 200 || quote.length < 15 || !unit || unit.length > 24) return null;
  const line = lines.find((l) => flat(l).includes(flat(quote)));
  if (!line || !holds(quote, n) || holds(q, n)) return null;
  if (!cleanLine(q) || !cleanLine(line) || namesPlace(q, names) || METRIC.test(q) || METRIC.test(unit) || unit === 'm') return null;
  if (kind === 'day' && (unit !== 'year' || !line.startsWith(`${n} – `))) return null;
  if ((unit === 'year') !== /\byear\b/i.test(q)) return null;
  if (avoid.some((a) => flat(a) === flat(q))) return null;
  return { q, unit, answer: n, quote };
}

const THEMED = `You write for a day out that two or more people share. The day has a theme. You get SOURCES: lines from Wikipedia about things that suit it. Use nothing else, not even things you are sure of.
Write "asks" (guess-off questions: each person guesses a number and the closest wins) and "drops" (one surprising fact, told the way a friend would tell it).
Rules for both:
- "quote" is copied from one source line word for word, long enough to prove everything you say.
- Fine for any age, and for friends and families as much as couples. Never about money, alcohol, weapons, crime, politics, religion, disasters, illness or anyone dying. US English.
- Nothing that can change with time: no "current", no "how many now", no record without its year.
- US units only: feet, inches, miles, acres, pounds, gallons, °F. If the source gives a size only in metric units, write about something else. Never convert.
- Pick what would make someone say "no way". Skip dry definitions. Each one about something different.
Asks: the answer is one whole number that appears in the quote. The question stands on its own, has one clear answer and never contains or hints at it. "unit" is "year" for years, otherwise a short plural noun. Prefer amounts and sizes to years. Under 140 characters.
Drops: one or two short sentences, under 170 characters, that make sense with no other context. Never give away the answer to one of your asks.
Reply with ONLY JSON: {"asks":[{"q":string,"unit":string,"answer":number,"quote":string}],"drops":[{"text":string,"quote":string}]}`;

const CHECK_DROPS = `You check facts. For each item you get a statement and a quote from a source.
Reply with ONLY a JSON array, one entry per item in order: {"ok": true} if the quote alone proves everything in the statement, otherwise {"ok": false}.`;

// A drop's own checks: its quote is in the source, and every number in it is in the quote.
export function soundDrop(f, lines, { names = [], avoid = [] }) {
  const text = String(f?.text ?? '').trim(), quote = String(f?.quote ?? '').trim();
  if (text.length < 30 || text.length > 200 || quote.length < 15) return null;
  const line = lines.find((l) => flat(l).includes(flat(quote)));
  if (!line || !cleanLine(line) || GRIM.test(text) || METRIC.test(text) || namesPlace(text, names) || avoid.some((a) => flat(a) === flat(text))) return null;
  return (text.match(/\d[\d,]*/g) ?? []).every((x) => holds(quote, Number(x.replace(/,/g, '')))) ? { text, quote } : null;
}

// Questions and facts that belong to the plan's theme, from articles picked for it (lib/themeData.js). Same
// rules as above: quoted, found by code, then read a second time. What's missing comes from the spare ones.
export async function themeFacts({ theme, titles, count, names = [], avoid = [] }, { complete, read = readArticle, log = () => {} }) {
  try {
    const sources = (await Promise.all(titles.map((t) => read(t).catch(() => null)))).filter(Boolean)
      .map((a) => ({ ...a, lines: areaLines(plainText(a.text)) })).filter((a) => a.lines.length);
    if (!sources.length) return { asks: [], drops: [] };
    const got = parse(await complete(THEMED, [{ role: 'user', content: [
      `Theme: ${theme}. Write ${count + 2} asks and ${count + 2} drops.`,
      ...(avoid.length ? [`They have already had these, so write about other things:\n${avoid.slice(-40).join('\n')}`] : []),
      ...sources.map((a) => `SOURCE, ${a.title}:\n${a.lines.join('\n').slice(0, 5000)}`),
    ].join('\n\n') }]));
    const from = (list, check) => (Array.isArray(list) ? list : []).map((f) => { for (const a of sources) { const ok = check(f, a.lines); if (ok) return { ...ok, source: a.title, url: a.url }; } return null; }).filter(Boolean);
    const asks = from(got.asks, (f, l) => sound(f, l, { kind: 'theme', names, avoid }));
    const drops = from(got.drops, (f, l) => soundDrop(f, l, { names, avoid }));
    const second = async (prompt, items) => (items.length ? parse(await complete(prompt, [{ role: 'user', content: JSON.stringify(items) }])) : []);
    const [a2, d2] = await Promise.all([
      second(CHECK, asks.map(({ q, unit, quote }) => ({ question: q, unit, quote }))).catch(() => []),
      second(CHECK_DROPS, drops.map(({ text, quote }) => ({ statement: text, quote }))).catch(() => []),
    ]);
    const agreed = asks.filter((f, i) => a2[i]?.n === f.answer);
    const out = { asks: agreed, drops: drops.filter((f, i) => d2[i]?.ok === true && !agreed.some((x) => x.source === f.source && holds(f.text, x.answer))) };
    log(`Theme extras: ${out.asks.length} questions and ${out.drops.length} facts made for this plan`);
    return out;
  } catch (e) {
    log(`Theme extras: using the spare ones (${e.message})`);
    return { asks: [], drops: [] };
  }
}

const dayTitle = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });

// `names` are the places in the shortlist; `avoid` the questions these people already had.
export async function localFacts({ label, dates, names = [], avoid = [] }, { complete, read = readArticle, log = () => {} }) {
  try {
    const get = (t) => read(t).catch(() => null);
    // A town's own article is often dry, so the writer names landmarks near it. A wrong title just finds nothing.
    const near = async () => {
      const got = parse(await complete(NEARBY, [{ role: 'user', content: `Town: ${label}\nThey have already had questions about these, so choose others: ${avoid.slice(-40).join(' ') || 'none'}` }]));
      return (Array.isArray(got) ? got : []).filter((t) => typeof t === 'string' && !namesPlace(t, names)).slice(0, 6);
    };
    const [places, ...days] = await Promise.all([
      near().catch(() => []).then((more) => Promise.all([label, ...more].map(get))),
      ...dates.map((d) => get(dayTitle(d))),
    ]);
    const areas = places.filter(Boolean).map((a) => ({ ...a, lines: areaLines(plainText(a.text)) })).filter((a) => a.lines.length);
    const daySrc = days.map((d, i) => d && { ...d, date: dates[i], lines: dayLines(plainText(d.text)) }).filter(Boolean);
    const want = dates.length;
    const ask = [
      `Write ${want + 3} area questions about ${label}${areas.length ? '' : ' (none: no sources, return [])'} and 2 day questions for each date.`,
      ...(avoid.length ? [`They have already had these, so ask about other things:\n${avoid.slice(-40).join('\n')}`] : []),
      ...areas.map((a) => `AREA SOURCE, ${a.title}:\n${a.lines.join('\n').slice(0, 5000)}`),
      ...daySrc.map((d) => `DAY SOURCE for ${d.date}:\n${d.lines.join('\n').slice(0, 6000)}`),
    ].join('\n\n');
    if (!areas.length && !daySrc.length) return [];
    const got = parse(await complete(SYSTEM, [{ role: 'user', content: ask }]));
    const found = [];
    for (const f of got.area ?? []) for (const a of areas) { const ok = sound(f, a.lines, { kind: 'area', names, avoid }); if (ok) { found.push({ ...ok, kind: 'area', source: a.title, url: a.url }); break; } }
    for (const f of got.day ?? []) { const s = daySrc.find((d) => d.date === f?.date); const ok = s && sound(f, s.lines, { kind: 'day', names, avoid }); if (ok) found.push({ ...ok, kind: 'day', date: s.date, source: s.title, url: s.url }); }
    if (!found.length) return [];
    const seconds = parse(await complete(CHECK, [{ role: 'user', content: JSON.stringify(found.map(({ q, unit, quote }) => ({ question: q, unit, quote }))) }]));
    const agreed = found.filter((f, i) => seconds[i]?.n === f.answer);
    const area = agreed.filter((f) => f.kind === 'area');
    const out = dates.flatMap((date, i) => [area[i] && { ...area[i], date }, agreed.find((f) => f.kind === 'day' && f.date === date)]).filter(Boolean)
      .map((f) => ({ id: `own-${createHash('sha1').update(f.q).digest('hex').slice(0, 10)}`, ...f }));
    log(`Guess-offs: ${out.length} of ${want * 2} made for this plan (${found.length} written, ${agreed.length} passed the second check)`);
    return out;
  } catch (e) {
    log(`Guess-offs: using the general questions (${e.message})`);
    return [];
  }
}
