'use client';
import { useEffect, useRef, useState } from 'react';
import Puzzle from './Puzzle';
import Mascot from './Mascot';
import Confetti from './Confetti';
import Memories, { useMemories, PickFile, Feedback } from './Memories';
import CoupleAsk from './CoupleAsk';
import { useHold } from './AskMallow';
import Nudges from './Nudges';
import { RememberMe } from './Remember';
import EmailLink from './EmailLink';
import Brand from './Brand';
import useCopy from './useCopy';
import Stops from './Stops';
import AddToCalendar from './AddToCalendar';
import GuessOff from './GuessOff';
import ToastMeter from './ToastMeter';
import { GiftWrapped, GiftNote, GiftNoteFolded } from './Gift';
import FavorShop from './FavorShop';
import { rankFor, RANKS } from '../lib/ranks';
import { when, releases, nextRelease, STAGE_NAMES, t12 } from '../lib/scheduleText';
import { words } from '../lib/labels';
import { nextDateHref } from '../lib/draft';
import TryThemes from './TryThemes';
import VerdictChips from './VerdictChips';

const fmtDate = (d) => new Date(`${d}T12:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const CHEERS = ['You cracked it!', 'Ha! Too clever.', 'Seal broken. Go on, look.', 'High five!'];
const OOPS = ['Not quite. Try again?', 'Close... maybe?', 'Nope! Want a hint?'];
const POKES = [['five', 'Up top!'], ['giggle', 'Hee! That tickles.'], ['love', 'You lot are cute.'], ['wow', 'Oh! Hello.']];

function countdown(iso, now) {
  const ms = new Date(iso) - now;
  if (ms <= 0) return null;
  const d = Math.floor(ms / 864e5); const h = Math.floor((ms % 864e5) / 36e5); const m = Math.floor((ms % 36e5) / 6e4);
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
}

// Every date is over: the page is about how it went and what's next, not clues.
const allBehind = (v) => v.dates.length > 0 && v.dates.every((d) => d.over);

export default function SeasonClient({ token, initial, preview = false, backHref, pushKey, plannerToken, shareUrl, mailOn }) {
  const [revealed, setRevealed] = useState([]);
  const [v, setV] = useState(initial);
  const [mood, setMood] = useState('idle');
  const [say, setSay] = useState(() => { if (!initial.opened) return 'Someone left you a riddle...'; if (allBehind(initial)) return 'That’s a wrap. How was it?'; const ready = initial.dates.find((d) => d.canAnswer && !d.unlocked && !d.over); if (ready) return `${fmtDate(ready.date).split(',')[0]}’s clue is ready. Go on, have a guess.`; const n = nextRelease(initial.dates); return n ? `Next up: ${fmtDate(n.date).split(',')[0]}’s ${n.label.toLowerCase()}, ${when(n.at, initial.timezone)}.` : 'Every clue is out. Go get them!'; });
  const [burst, setBurst] = useState(0);
  const [shake, setShake] = useState('');
  const [now, setNow] = useState(() => new Date());
  const moodTimer = useRef();
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t); }, []);
  // A page left open keeps the promise that things open by themselves: when a release time passes, fetch the page again.
  const checked = useRef(Date.now());
  useEffect(() => {
    const since = checked.current; checked.current = now.getTime();
    if (preview || !token) return;
    const due = v.dates.flatMap((d) => [...Object.values(d.times ?? {}), d.placeAt, d.autoAt, d.step?.promptAt]).some((t) => { const at = Date.parse(t); return at > since && at <= now.getTime(); });
    if (due) catchUp().then((got) => got && react('wow', 'Something new just opened. Have a look.')).catch(() => { checked.current = since; });
  }, [now]); // eslint-disable-line react-hooks/exhaustive-deps
  // On the date itself two phones share one plan: when the page comes back into view, and once a minute, catch up with
  // the other one. Taps made with no signal are sent first, so catching up never moves anyone back a stop.
  const unsent = useRef([]);
  const catchUp = async () => {
    while (unsent.current.length) {
      const r = await fetch(`/api/s/${token}/step`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(unsent.current[0]) });
      if (!r.ok) return false;
      unsent.current.shift();
    }
    const r = await fetch(`/api/s/${token}`, { cache: 'no-store' });
    if (r.ok) { const nv = await r.json(); if (!unsent.current.length) { setV(nv); return true; } }
    return false;
  };
  const under = !preview && !!token && v.dates.some((d) => d.unlocked && d.step && !d.over);
  useEffect(() => {
    if (!under) return;
    const go = () => { if (document.visibilityState === 'visible') catchUp().catch(() => {}); };
    const t = setInterval(go, 60000);
    document.addEventListener('visibilitychange', go); window.addEventListener('online', go);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', go); window.removeEventListener('online', go); };
  }, [under]); // eslint-disable-line react-hooks/exhaustive-deps
  const palette = v.theme.palette;

  const react = (m, line, ms = 1900) => {
    setMood(m); setSay(line); clearTimeout(moodTimer.current);
    moodTimer.current = setTimeout(() => setMood('idle'), ms);
  };

  async function call(path, payload) {
    if (preview) { react('oops', 'This is a preview. Only the real link can unlock.'); return null; }
    const r = await fetch(`/api/s/${token}/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }).catch(() => null);
    if (!r?.ok) { react('oops', 'Hmm, the line went quiet. Try again?'); return null; }
    const j = await r.json(); setV(j.view); return j;
  }

  // Preview: checked on the server without saving. Returns what to show under the clue.
  async function previewTry(date, word, reveal = false) {
    try {
      const r = await fetch(`/api/p/${plannerToken}/preview`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ date, guess: word, reveal, revealed, steps }) });
      if (!r.ok) return { kind: 'err', text: 'Couldn’t check that. Try again?' };
      const j = await r.json(); setV(j.view); setRevealed(j.revealed); setSteps(j.steps);
      if (j.ok) { react('cheer', CHEERS[0], 2200); setBurst((b) => b + 1); return { kind: 'ok', clear: true, text: j.surprised ? 'Correct! The place stays hidden because you’re being surprised too.' : 'Correct! This is the first stop, as they’ll see it on the day. Tap through the rest.' }; }
      if (reveal) return { kind: 'ok', clear: true, text: j.surprised ? 'Revealing is off: you’re being surprised too.' : 'Revealed. On the real link this only opens with the right answer.' };
      react('oops', OOPS[0]); setShake(date); setTimeout(() => setShake(''), 450);
      return { kind: 'wrong', text: `“${word.trim()}” isn’t it.` };
    } catch { return { kind: 'err', text: 'Couldn’t check that. Try again?' }; }
  }

  // "We're here", "What's next?", skip, or the whole plan.
  const [steps, setSteps] = useState({}); // a preview's own place in each date; nothing is saved
  async function step(d, act, stop) {
    const cheer = () => react(act === 'here' ? 'wow' : 'cheer', act === 'here' ? 'You made it! One thing to do.' : act === 'next' ? 'Off we go!' : 'All right. Here you are.', 2200);
    try {
      const r = preview
        ? await fetch(`/api/p/${plannerToken}/preview`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ date: d.date, guess: '', revealed, steps, step: { act, stop } }) })
        : await fetch(`/api/s/${token}/step`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ date: d.date, act, stop }) });
      if (!r.ok) return { error: 'That didn’t go through. Try again?' };
      const j = await r.json(); setV(j.view);
      if (preview) { setSteps(j.steps); cheer(); return null; }
      if (!j.ok) return { error: j.reason === 'too-early' ? 'A little early. This opens an hour before you start.' : 'That didn’t go through. Try again?' };
      cheer(); return null;
    } catch {
      // No signal. The page already holds this one step, sealed: open it here and send the tap later.
      const a = preview ? null : unseal(d.step?.ahead);
      if (a?.act !== act) return { error: 'No signal. Try again when you have a bar or two.' };
      unsent.current.push({ date: d.date, act, stop });
      setV((x) => ({ ...x, dates: x.dates.map((y) => (y.date !== d.date ? y : act === 'here'
        ? { ...y, stops: y.stops.map((s, i) => (i === stop ? { ...s, whatToDo: a.whatToDo } : s)), step: { ...y.step, here: true, ahead: null } }
        : { ...y, stops: [...y.stops, { ...a.stop, whatToDo: null }], step: { ...y.step, i: stop + 1, here: false, last: stop + 2 === y.step.total, hereFrom: null, nearby: null, ahead: null } })) }));
      cheer(); return null;
    }
  }

  // Every guess gets an answer shown right under the clue, plus Mallow's reaction.
  async function guess(which, word) {
    if (preview) return previewTry(which, word);
    let r;
    try { r = await fetch(`/api/s/${token}/unlock`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ which, guess: word }) }); }
    catch { return { kind: 'err', text: 'No connection. Try again?' }; }
    if (!r.ok) return { kind: 'err', text: 'Hmm, that didn’t go through. Try again?' };
    const j = await r.json(); setV(j.view);
    if (j.ok && j.early) { const placeAt = j.view.dates.find((x) => x.date === which)?.placeAt; react('wow', `Code cracked! +${j.points} points.`, 3200); setBurst((b) => b + 1); return { kind: 'ok', clear: true, text: `Cracked! +${j.points} points. The place stays secret until ${placeAt ? when(placeAt, j.view.timezone) : 'the day'}.` }; }
    if (j.ok) { react(which === 'opener' ? 'cheer' : Math.random() < 0.5 ? 'love' : 'cheer', which === 'opener' ? 'You’re in! Your first letter is waiting.' : CHEERS[Math.floor(Math.random() * CHEERS.length)], 2200); setBurst((b) => b + 1); return { kind: 'ok', clear: true, text: which === 'opener' ? 'You’re in!' : 'Correct! Scroll down: here’s your first stop.' }; }
    if (j.reason === 'slow-down') { react('oops', 'Whoa, lots of guesses.'); return { kind: 'err', text: 'Lots of guesses! Take a breath and try again in a few minutes.' }; }
    if (j.reason === 'not-open') return { kind: 'err', text: 'Not open yet. Check the times above.' };
    react('oops', OOPS[Math.floor(Math.random() * OOPS.length)]); setShake(which); setTimeout(() => setShake(''), 450);
    return { kind: 'wrong', text: `“${word.trim()}” isn’t it.` };
  }

  const [asking, setAsking] = useState(false);
  const hold = useHold(() => !preview && token && setAsking(true));
  const mem = useMemories(token, !preview && !!token && v.opened, { theme: v.themeId, palette });
  const next = v.dates.find((d) => !d.unlocked && !d.solved) ?? v.dates.find((d) => !d.unlocked);
  // What they came for first: tonight's or the next date, then later ones, then the ones already behind them.
  const past = v.dates.filter((d) => d.over).reverse();
  const ordered = [...v.dates.filter((d) => !d.over), ...past];
  if (v.gift?.sealed) return (
    <main id="main" className="wrap">
      <div className="topbar slim"><Brand theme={v.themeId} palette={palette} /></div>
      <GiftWrapped g={v.gift} tz={v.timezone} />
    </main>
  );
  return (
    <main id="main" className="wrap">
      {!preview && token && <RememberMe kind="couple" token={token} title={v.title} />}
      <Confetti burst={burst} theme={v.themeId} palette={palette} />
      {preview && <PreviewBar backHref={backHref} shareUrl={shareUrl} surprised={!plannerToken} dates={v.dates} tz={v.timezone} v={v} />}

      <div className="topbar slim"><Brand theme={v.themeId} palette={palette} /></div>
      <header>
        <p className="eyebrow accent" style={{ margin: 0 }}>{v.theme.name}</p>
        <h1 style={{ marginTop: 8 }}>{v.title}</h1>
        {v.onePhone && <p className="small group-line" style={{ margin: '6px 0 0' }}>A family adventure for {v.onePhone}, on one phone. Pass it around.</p>}
        {v.group && <p className="small group-line" style={{ margin: '6px 0 0' }}>{v.viewer ? <><strong>Hi {v.viewer}!</strong> </> : null}A {v.family ? 'family' : 'group'} adventure for {v.group.size}{v.group.names.length ? `: ${v.group.names.join(', ')}` : ''}. Whoever cracks a clue first opens it for everyone.</p>}
        {v.opened && <div className="tally" aria-live="polite">
          <span><b>{v.dates.filter((d) => d.unlocked).length}</b>of {v.dates.length} opened</span>
          <span><b>{v.points}</b>points</span>
        </div>}
        {v.opened && Object.values(v.guessTally ?? {}).some((x) => x > 0) && (
          <p className="small guess-tally">🏆 Guess-offs: {(v.players ?? []).map((p, i) => <span key={p.id}>{i ? ' · ' : ''}<b>{p.name} {v.guessTally[p.id] ?? 0}</b></span>)}</p>)}
      </header>

      <div className="row" style={{ alignItems: 'flex-end', flexWrap: 'nowrap', margin: '12px 0 24px' }}>
        <button type="button" {...hold} onClick={() => { const [m, l] = POKES[Math.floor(Math.random() * POKES.length)]; react(m, l, 1400); }} style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer' }} aria-label="High five Mallow">
          <Mascot theme={v.themeId} palette={palette} mood={mood} />
          {mem && <span className="stamp-mascot" aria-hidden="true"><Mascot theme={v.themeId} palette={palette} mood="cheer" /></span>}
        </button>
        <div className="speech" key={say} role="status">{say}</div>
      </div>

      {!v.opened ? (() => {
        const letter = (
          <section className={`card stack envelope locked ${shake === 'opener' ? 'shake' : ''}`}>
            <p className="eyebrow">A sealed letter</p>
            <p className="serif rich" style={{ fontSize: '1.25rem', lineHeight: 1.45 }}>{v.opener.teaser}</p>
            {v.opener.clue && <p className="small rich" role="status" style={{ margin: 0 }}><strong>Clue:</strong> {v.opener.clue}</p>}
            <GuessForm onGuess={(w) => guess('opener', w)} label="Your answer" />
            <div className="row" style={{ gap: 10 }}>
              {!v.opener.clue && <button type="button" className="btn ghost small" onClick={async () => { const j = await call('hint', { date: 'opener' }); if (j?.ok) react('think', 'Fine, fine. A little nudge.', 2400); }}>Give us a clue</button>}
              <button type="button" className="btn ghost small" onClick={async () => { const j = await call('unlock', { which: 'opener', stuck: true }); if (j?.ok) react('love', j.answer ? `It was “${j.answer.toLowerCase()}”. You’re in!` : 'You’re in!', 4000); }}>Reveal the letter</button>
            </div>
          </section>
        );
        return v.gift ? <GiftNote g={v.gift} token={token}>{letter}</GiftNote> : letter;
      })() : (
        <div className="stack">
          {v.gift && <GiftNoteFolded g={v.gift} />}
          {ordered.map((d, i) => (
            <div key={d.date} className="stack">
            {d === past[0] && ordered.length > past.length && <h2 className="behind">Already behind you</h2>}
            <DateCard d={d} n={words(v)} now={now} tz={v.timezone} shake={shake === d.date} isNext={next?.date === d.date}
              onGuess={(w) => guess(d.date, w)}
              onReveal={preview && plannerToken ? () => previewTry(d.date, '', true) : null}
              onStuck={preview ? null : async () => { const j = await call('unlock', { which: d.date, stuck: true }); if (j?.ok) react('love', 'No shame. Here’s your first stop!', 2600); else if (j) react('oops', 'Not yet: the last clue comes first.'); }}
              onHint={async () => { if (preview) { setV((x) => ({ ...x, dates: x.dates.map((y) => y.date === d.date ? { ...y, hint: y.hint ?? y.previewHint ?? 'Hints stay hidden while you’re being surprised too.' } : y) })); return; } const j = await call('hint', { date: d.date }); if (j?.ok) react('think', 'Fine, fine. A little nudge.', 2400); }}
              onStep={preview && !plannerToken ? null : (act, stop) => step(d, act, stop)}
              onThink={() => mood === 'idle' && react('think', 'Ooh, what could it be...', 2600)}
              onChallenge={async (i) => { const j = await call('challenge', { date: d.date, index: i }); if (j?.ok) react('cheer', 'Points!', 1200); }}
              onProof={async (i, file) => { react('think', 'Ooh, let me see...', 4000); const m = await mem.add(file, { date: d.date, challenge: i }); if (m) { react('wow', 'Proof accepted! Points!', 2200); setBurst((b) => b + 1); const r = await fetch(`/api/s/${token}`); if (r.ok) setV(await r.json()); } else react('oops', 'That upload didn’t go through.'); }}
              proofBusy={!!mem.busy} canProof={!preview && !!token} preview={preview} playUrl={shareUrl} names={v.names} players={v.players} me={v.me}
              onGuessOff={async (id, payload) => { const j = await call('guessoff', { date: d.date, id, ...payload }); if (!j) return 'That didn’t save. Check your connection and try again.'; if (!j.ok) return j.error ?? 'That didn’t save. Try again.';
                const g = j.view.dates.find((x) => x.date === d.date)?.guessOffs?.find((x) => x.id === id);
                const nm = (k) => j.view.players?.find((p) => p.id === k)?.name || 'Someone';
                if (g?.winners) { react('wow', g.winners.length > 1 ? 'A tie! Points all round.' : `${nm(g.winners[0])} takes it!`, 2600); setBurst((b) => b + 1); }
                else react('think', j.view.group ? 'Locked in. Waiting on the others!' : v.vibe === 'friends' ? 'Locked in. Your turn!' : 'Locked in. Your turn, other half!', 2000); return null; }}
              onVerdict={async (verdict) => { const j = await call('verdict', { date: d.date, verdict }); if (j?.ok) react(verdict === 'more' ? 'love' : 'think', verdict === 'more' ? 'Noted! More of that coming up.' : 'Got it. I’ll steer away from that.', 2400); }} />
            {/* Right after the date they came for, never in front of it. */}
            {i === 0 && !preview && token && <>
              <Nudges token={token} pushKey={pushKey} onChange={(on) => on && react('love', "I'll tap you when it's time.", 2200)} />
              <div className="save-place"><EmailLink api={`/api/s/${token}/email`} compact title="🔖 Save my place" blurb="Email + a code to get back here on any device." /></div>
            </>}
            </div>
          ))}
          {!preview && allBehind(v) && <section className="card stack" aria-labelledby="nx-h">
            <h2 id="nx-h" style={{ margin: 0 }}>Ready for another?</h2>
            <a className="btn" style={{ alignSelf: 'flex-start' }} href={nextDateHref(v.town, v.family, { kind: 'couple', token })}>Plan our next {words(v).one} <span className="arrow" aria-hidden="true">→</span></a>
            <TryThemes themes={v.themesToTry} town={v.town} family={v.family} from={{ kind: 'couple', token }} />
          </section>}
          <section className="card" aria-label="Your points"><ToastMeter points={v.points} max={v.maxPoints} breakdown={v.breakdown} n={words(v)} /></section>
          {v.opened && v.favors && <FavorShop f={v.favors} names={v.names} act={async (payload, cheer) => {
            const j = await call('favor', payload); if (!j) return false;
            if (!j.ok) { react('oops', j.error ?? 'Hmm, try again.'); return false; }
            if (cheer) { react(payload.action === 'buy' ? 'giggle' : 'cheer', cheer, 2600); if (payload.action === 'buy') setBurst((b) => b + 1); }
            return true; }} />}
          {v.finale && <section className="card reveal" style={{ textAlign: 'center' }}>
            <p className="eyebrow">The last letter</p>
            <p className="serif rich" style={{ fontSize: '1.2rem' }}>{v.finale.text}</p>
            <p className="muted">{v.finale.nextSeasonTeaser}</p>
            <p className="score">{v.points} points · {rankFor(v.points, v.maxPoints).emoji} {rankFor(v.points, v.maxPoints).name}</p>
          </section>}
          {!preview && token && <Memories mem={mem} dates={v.dates.filter((d) => d.unlocked)} n={words(v)} theme={v.themeId} minors={v.minors} />}
          {!preview && token && v.dates.some((d) => d.solved) && <Feedback url={`/api/s/${token}/feedback`} who={v.onePhone ? "your family" : v.group ? "the crew" : "you two"} minors={v.minors} />}
          {!preview && token && <CoupleAsk token={token} open={asking} onOpen={() => setAsking(true)} onClose={() => setAsking(false)} onMood={(m) => react(m, m === 'love' ? 'Thank you! The team will see that.' : m === 'think' ? 'Hmm, let me think…' : '', 2000)} />}
          {!preview && token && <AddToCalendar items={[{ token, label: 'Add to my calendar' }]} dates={v.dates.map((d) => d.date)} />}
        </div>
      )}
    </main>
  );
}

function unseal(x) {
  try { return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(x), (c) => c.charCodeAt(0)))); } catch { return null; }
}
const LADDER_NAMES = { cipher: 'coded message', cryptic: 'riddle', easy: 'easy clue' };
const weekday = (iso) => new Date(`${iso}T12:00`).toLocaleDateString('en-US', { weekday: 'long' });
// Times shown in the season's own time zone, so "7am" means 7am where the date happens.
const whenLabel = (iso, now, tz) => {
  const o = tz ? { timeZone: tz } : {};
  const day = (d) => d.toLocaleDateString('en-CA', o);
  const t = new Date(iso);
  const days = Math.round((Date.parse(day(t)) - Date.parse(day(now))) / 864e5);
  const time = t.toLocaleTimeString('en-US', { ...o, hour: 'numeric', minute: '2-digit' }).replace(':00', '').replace(' ', '').toLowerCase();
  return days === 0 ? `today ${time}` : days === 1 ? `tomorrow ${time}` : `${t.toLocaleDateString('en-US', { ...o, weekday: 'short' })} ${time}`;
};

// Hint after hint: the three steps of a date's puzzle, in order.
function Ladder({ d, now, tz }) {
  const steps = ['cipher', 'cryptic', 'easy'];
  const at = steps.indexOf(d.solved && d.solvedStage !== 'revealed' ? d.solvedStage : d.stage);
  return (
    <ol className="ladder" aria-label="Clue steps, in order">
      {steps.map((k, i) => (
        <li key={k} className={i === at ? 'now' : i < at ? 'past' : ''} aria-current={i === at ? 'step' : undefined}>
          <b>{i + 1}</b>
          <span>{STAGE_NAMES[k]}</span>
          <small>{i < at || (i === at && d.stage !== 'sealed') ? (i === at ? (d.solved ? 'solved' : 'now') : 'passed') : whenLabel(d.times[k], now, tz)}</small>
        </li>
      ))}
    </ol>
  );
}

// A coded message: one line of code, or a written puzzle with a title and a line for each letter.
function CodeText({ text, small }) {
  const [title, ...rest] = text.split('\n');
  if (!rest.length) return <p className={small ? 'mono' : 'cipher-text mono'} style={small ? { margin: 0 } : undefined} role="group" aria-label="Coded answer">{text}</p>;
  return <div className={`cipher-lines ${small ? 'small' : ''}`}><p><strong>{title}</strong></p>{rest.map((l, i) => <p key={i}>{l}</p>)}</div>;
}

// The answer box. Every try gets a visible result right here: right, wrong (text kept, hint offered),
// or a problem. In preview the planner can also Reveal anyway.
function GuessForm({ onGuess, onFocus, label, length, onHint, hintLabel, onReveal, quiet = false }) {
  const [w, setW] = useState('');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  const run = async (fn) => { setBusy(true); const r = await fn(); setBusy(false); if (r) { setRes(r); if (r.clear) setW(''); } };
  return (
    <form className="stack" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); if (!w.trim()) return; run(() => onGuess(w)); }}>
      {length ? <div className="letters" role="img" aria-label={`${length} letters`}>{Array.from({ length }, (_, i) => <span key={i} />)}</div> : null}
      <div className="row" style={{ flexWrap: 'nowrap' }}>
        <label className="sr" htmlFor={label} style={{ position: 'absolute', left: -9999 }}>{label}</label>
        <input id={label} onFocus={onFocus} value={w} onChange={(e) => { setW(e.target.value); if (res?.kind !== 'ok') setRes(null); }} placeholder="One word" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={40} aria-describedby={`${label}-res`} aria-invalid={res?.kind === 'wrong' || undefined} />
        <button className={`btn ${quiet ? 'ghost' : ''}`} disabled={busy || !w.trim()}>{busy ? 'Checking…' : 'Unlock'}</button>
      </div>
      <div id={`${label}-res`} role="status" aria-live="polite" className={res ? `guess-res ${res.kind}` : 'guess-res'}>
        {res && <span>{res.text}</span>}
        {res?.kind === 'wrong' && onHint && <button type="button" className="linkish small" onClick={() => { onHint(); setRes({ kind: 'wrong', text: 'Hint added above. Try again!' }); }}>{hintLabel}</button>}
      </div>
      {onReveal && <button type="button" className="linkish small" style={{ alignSelf: 'flex-start' }} disabled={busy} onClick={() => run(onReveal)}>Skip to the plan (preview only)</button>}
    </form>
  );
}

// Nobody misses their own date over a riddle: a give-up button on the day, and the place opens
// by itself 90 minutes before the start either way.
function Stuck({ d, tz, onStuck }) {
  const [sure, setSure] = useState(false);
  if (!d.autoAt) return null;
  return (
    <div className="stuck small">
      {d.canGiveUp && onStuck && (sure
        ? <span className="row" style={{ gap: 10 }}>No points for this one. <button type="button" className="btn small" onClick={onStuck}>Yes, show us</button><button type="button" className="linkish small" onClick={() => setSure(false)}>Keep trying</button></span>
        : <button type="button" className="linkish small" onClick={() => setSure(true)}>We’re stuck. Just tell us where we’re going</button>)}
      <p className="muted" style={{ margin: '4px 0 0' }}>Still stuck by {when(d.autoAt, tz)}? Your first stop opens on its own, in time to leave.</p>
    </div>
  );
}

// The theme's own fact: arrives with the first clue, and stays.
function Drop({ x }) {
  if (!x) return null;
  return <div className="drop"><p className="eyebrow">{x.title}</p><p>{x.text} <a className="small" href={x.source.url} target="_blank" rel="noreferrer">Source</a></p></div>;
}

function DateCard({ d, n = words(null), now, tz, shake, isNext, onGuess, onReveal, onHint, onStuck, onChallenge, onThink, onProof, proofBusy, canProof, preview, playUrl, onVerdict, names, players, me, onGuessOff, onStep }) {
  const wait = !d.open ? countdown(d.sequence && d.times ? d.times.cipher : d.opensAt, now) : null;
  return (
    <section className={`card stack envelope date ${isNext ? 'next' : ''} ${!isNext && !d.unlocked ? 'later' : ''} ${d.unlocked ? 'reveal' : 'locked'} ${shake ? 'shake' : ''}`} aria-label={fmtDate(d.date)}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <p className="eyebrow" style={{ margin: 0 }}>{fmtDate(d.date)} · {t12(d.start)}</p>
        {d.unlocked ? <span className="pill ok">{d.solvedBy ? `Cracked by ${d.solvedBy}` : 'Opened'}</span> : d.solved ? <span className="pill ok">{d.solvedBy ? `Cracked by ${d.solvedBy}` : 'Solved'}</span> : d.open ? <span className="pill">{d.canAnswer ? 'Ready to solve' : `Clue ${d.stage === 'cipher' ? 1 : 2} of 3`}</span> : <span className="pill">First clue in {wait ?? 'a moment'}</span>}
      </div>
      <p className="serif rich teaser" style={{ fontSize: '1.2rem', lineHeight: 1.45, margin: 0 }}>{d.teaser}</p>
      {d.weather && (d.weather.text || d.weather.range || d.weather.dress) && !d.over && (
        <p className={`wear ${d.weather.text ? 'heads-up' : ''}`}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {d.weather.kind === 'wet' ? <><path d="M3 12a9 9 0 0 1 18 0z" /><path d="M12 12v6a2 2 0 0 0 4 0" /></> : <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>}
          </svg>
          <span>{d.weather.range && <strong>{d.weather.range}. </strong>}{d.weather.text ?? (d.weather.range && !d.weather.dress ? 'Looks comfortable.' : '')}{d.weather.dress && <>{d.weather.text && ' '}<strong>What to wear:</strong> {d.weather.dress}</>}</span>
        </p>
      )}

      {d.sequence && !d.unlocked && <Ladder d={d} now={now} tz={tz} />}
      {d.sequence && d.solved && !d.unlocked && (
        <p className="note" style={{ margin: 0 }}>Solved at the {LADDER_NAMES[d.solvedStage]} stage, +{d.stagePoints[d.solvedStage]} points. Where you’re going unlocks {when(d.placeAt, tz)}. Keep {t12(d.start)} to {t12(d.end)} free.</p>
      )}
      {d.open && !d.solved && !d.unlocked && <>
        {d.sequence && d.cipher && d.stage === 'cipher' && (
          <div className="cipher">
            <p className="eyebrow" style={{ margin: '0 0 6px' }}>Coded message</p>
            <CodeText text={d.cipher.text} />
          </div>
        )}
        {d.puzzle && <div><p className="eyebrow" style={{ margin: '0 0 6px' }}>{d.puzzle.kind === 'crossword' ? 'Mini crossword' : 'Word search'}</p><Puzzle p={d.puzzle} onTry={d.canAnswer ? onGuess : null} /></div>}
        {d.clue && (d.puzzle
          ? <details><summary className="small">Prefer a riddle? Read it instead</summary><p className="rich" style={{ margin: '6px 0 0' }}>{d.clue}</p></details>
          : <div><p className="eyebrow" style={{ margin: '0 0 6px' }}>{d.sequence ? 'The cryptic clue' : 'The clue'}</p><p className="rich" style={{ margin: 0 }}>{d.clue}</p></div>)}
        {d.sequence && d.cipher && d.stage !== 'cipher' && (
          <details className="small"><summary>See the coded message again</summary><div style={{ margin: '6px 0 2px' }}><CodeText text={d.cipher.text} small /></div></details>
        )}
        {d.hint ? <p className="small rich" style={{ margin: 0 }}><strong>{d.sequence ? 'Easy clue:' : 'Hint:'}</strong> {d.hint}</p>
          : d.sequence ? null
          : <button type="button" className="btn ghost small" style={{ alignSelf: 'flex-start' }} onClick={onHint}>Need a hint? (−2 points)</button>}
        {d.canAnswer ? <><GuessForm quiet={!isNext} onGuess={onGuess} onFocus={onThink} label={`Answer for ${d.date}`} length={d.answerLength} onReveal={onReveal}
          onHint={d.hint || d.sequence ? null : onHint}
          hintLabel="Get a hint (−2 points)" />
        <Stuck d={d} tz={tz} onStuck={onStuck} /></>
          : <p className="note" style={{ margin: 0 }}>Talk it over for now. The answer box opens with the last clue: <strong>{when(d.times.easy, tz)}</strong>.</p>}
      </>}
      {!d.unlocked && <Drop x={d.drop} />}
      {!d.open && isNext && <p className="note">Keep {t12(d.start)} to {t12(d.end)} free. {releases(d).filter((r) => r.key !== 'place').map((r) => `${r.label}: ${when(r.at, tz)}`).join(' · ')}.</p>}

      {d.unlocked && <>
        {d.over && (
          <div className="verdict">
            <p className="small" style={{ margin: 0 }}><strong>How was it?</strong> {d.verdict ? <span className="muted">Thanks, noted.</span> : `Shall Mallow plan more ${n.many} like this one?`}</p>
            <VerdictChips value={d.verdict} onPick={onVerdict} />
          </div>
        )}
        <Stops d={d} now={now} tz={tz} onStep={onStep} />
        <Drop x={d.drop} />
        {(d.challenges.length > 0 || d.guessOffs?.length > 0) && <details className="extras">
          <summary><span><strong>Challenges and games</strong><span className="small muted"> · {d.challenges.filter((c) => c.done).length} of {d.challenges.length} done{d.guessOffs?.length ? ` · ${d.guessOffs.length} guess-off${d.guessOffs.length > 1 ? 's' : ''}` : ''}</span></span><span className="pill">+{d.challenges.reduce((a, c) => a + (c.done ? 0 : c.points), 0)} pts left</span></summary>
          <div className="stack" style={{ marginTop: 12 }}>
        {d.challenges.length > 0 && <div><p className="eyebrow" style={{ margin: '4px 0 8px' }}>Challenges</p>
          <div className="stack">{[...d.challenges].sort((a, b) => !!b.game - !!a.game).map((c) => (
            c.capture ? (
              <div className={`check capture${c.bonus ? ' bonus' : ''}`} key={c.index}>
                <span>{c.bonus && <span className="pill bonus-pill">Bonus spot</span>} {c.text} <span className="pill">{c.points} pts</span>
                  {c.bonus?.mapsUrl && <> <a className="small" href={c.bonus.mapsUrl} target="_blank" rel="noreferrer">Map</a></>}</span>
                {c.done ? <span className="pill ok">Proof in</span>
                  : canProof && <PickFile accept={c.capture === 'video' ? 'video/*' : 'image/*'} onFile={(f) => onProof(c.index, f)} disabled={proofBusy}>{proofBusy ? 'Uploading…' : c.capture === 'video' ? 'Add the video' : 'Add the photo'}</PickFile>}
              </div>
            ) : <label className="check" key={c.index}><input type="checkbox" checked={c.done} onChange={() => onChallenge(c.index)} /><span>{c.game && <><span className="pill bonus-pill">All day: {c.game}</span> </>}{c.text} <span className="pill">{c.points} pts</span></span></label>
          ))}</div></div>}
        {d.guessOffs?.length > 0 && <div><p className="eyebrow" style={{ margin: '4px 0 8px' }}>Guess-offs · closest wins</p>
          <div className="stack">{d.guessOffs.map((g) => <GuessOff key={g.id} g={g} players={players} me={me} preview={preview} playUrl={playUrl}
            onGuess={(who, value) => onGuessOff(g.id, { who, value })} onSettle={(value) => onGuessOff(g.id, { settle: true, value })}
            onClose={me != null ? () => onGuessOff(g.id, { close: true }) : null} />)}</div></div>}
          </div>
        </details>}
      </>}
    </section>
  );
}

// Preview banner: stays pinned so Back to planning is always one tap away, and says plainly which link to send.
function PreviewBar({ backHref, shareUrl, surprised, dates = [], tz, v }) {
  const all = dates.flatMap((d) => releases(d).filter((r) => r.key !== 'place')).map((r) => r.at).filter(Boolean).sort();
  const upcoming = all.filter((t) => new Date(t) > new Date());
  const firstAt = upcoming[0] ?? null;
  const which = upcoming.length === all.length ? 'first' : 'next';
  const { copy, copied, failed } = useCopy();
  const full = shareUrl && typeof window !== 'undefined' ? `${window.location.origin}${shareUrl}` : shareUrl;
  return (
    <div className="preview-bar" role="region" aria-label="Preview controls">
      <a className="btn ghost small" href={backHref}>← Back to planning</a>
      <span className="small"><strong>Previewing {words(v).one} day.</strong> {firstAt ? <>{v?.group || v?.onePhone ? (v.family ? 'The family’s' : 'The group’s') : v?.vibe === 'friends' ? 'Their' : 'Your partner’s'} {which} clue arrives {when(firstAt, tz)}. </> : null}{shareUrl
        ? <>Send them their link (no answers in it): <button type="button" className="linkish small" onClick={() => copy(full)}>{copied ? 'Copied!' : failed ? 'Your browser blocked copying' : 'Copy their link'}</button></>
        : surprised ? 'Their link appears on your planning page once the plan is approved.' : 'Their link appears on your planning page once you approve the plan. Don’t send this preview page: it can reveal answers.'}</span>
    </div>
  );
}
