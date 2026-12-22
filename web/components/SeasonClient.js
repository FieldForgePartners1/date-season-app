'use client';
import { useEffect, useRef, useState } from 'react';
import Mascot from './Mascot';
import Confetti from './Confetti';
import Memories, { useMemories, PickFile, Feedback } from './Memories';
import CoupleAsk from './CoupleAsk';
import { useHold } from './AskMallow';
import Nudges from './Nudges';
import { RememberMe } from './Remember';
import ClueTweak from './ClueTweak';
import EmailLink from './EmailLink';
import Brand from './Brand';
import GuessOff from './GuessOff';
import FavourShop from './FavourShop';
import { rankFor, RANKS } from '../lib/ranks';

const fmtDate = (d) => new Date(`${d}T12:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const t12 = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const CHEERS = ['You cracked it!', 'Ha! Too clever.', 'Seal broken. Go on, look.', 'High five!'];
const OOPS = ['Not quite. Try again?', 'Close... maybe?', 'Nope! Want a hint?'];
const POKES = [['five', 'Up top!'], ['giggle', 'Hee! That tickles.'], ['love', 'You two are cute.'], ['wow', 'Oh! Hello.']];

function countdown(iso, now) {
  const ms = new Date(iso) - now;
  if (ms <= 0) return null;
  const d = Math.floor(ms / 864e5); const h = Math.floor((ms % 864e5) / 36e5); const m = Math.floor((ms % 36e5) / 6e4);
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function SeasonClient({ token, initial, preview = false, backHref, pushKey, plannerToken, mailOn }) {
  const [v, setV] = useState(initial);
  const [mood, setMood] = useState('idle');
  const [say, setSay] = useState(initial.opened ? 'Each letter opens on the morning of its date.' : 'Someone left you a riddle...');
  const [burst, setBurst] = useState(0);
  const [shake, setShake] = useState('');
  const [now, setNow] = useState(() => new Date());
  const moodTimer = useRef();
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t); }, []);
  const palette = v.theme.palette;

  const react = (m, line, ms = 1900) => {
    setMood(m); setSay(line); clearTimeout(moodTimer.current);
    moodTimer.current = setTimeout(() => setMood('idle'), ms);
  };

  async function call(path, payload) {
    if (preview) { react('oops', 'This is a preview. Only the real link can unlock.'); return null; }
    const r = await fetch(`/api/s/${token}/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    if (!r.ok) { react('oops', 'Hmm, the line went quiet. Try again?'); return null; }
    const j = await r.json(); setV(j.view); return j;
  }

  async function guess(which, word) {
    const j = await call('unlock', { which, guess: word });
    if (!j) return;
    if (j.ok && j.early) { react('wow', `Code cracked! +${j.points} points. The place stays secret until 7am on the day.`, 3200); setBurst((b) => b + 1); }
    else if (j.ok) { react(which === 'opener' ? 'cheer' : Math.random() < 0.5 ? 'love' : 'cheer', which === 'opener' ? 'You’re in! Your first letter is waiting.' : CHEERS[Math.floor(Math.random() * CHEERS.length)], 2200); setBurst((b) => b + 1); }
    else if (j.reason === 'slow-down') react('oops', 'Whoa, lots of guesses. Take a breath and try again in a bit.');
    else if (j.reason === 'not-open') react('think', v.sequence ? 'Patience! The coded message arrives two days before.' : 'Patience! That one opens on the morning of the date.');
    else { react('oops', OOPS[Math.floor(Math.random() * OOPS.length)]); setShake(which); setTimeout(() => setShake(''), 450); }
  }

  const [asking, setAsking] = useState(false);
  const hold = useHold(() => !preview && token && setAsking(true));
  const mem = useMemories(token, !preview && !!token && v.opened, { theme: v.themeId, palette });
  const next = v.dates.find((d) => !d.unlocked && !d.solved) ?? v.dates.find((d) => !d.unlocked);
  return (
    <main className="wrap">
      {!preview && token && <RememberMe kind="couple" token={token} title={v.title} />}
      <Confetti burst={burst} theme={v.themeId} palette={palette} />
      {preview && <div className="card row" style={{ justifyContent: 'space-between', marginBottom: 16, padding: 12 }}><span className="small"><strong>Preview.</strong> Every clue is shown open. On the real link each opens at 7am on its day.</span><a className="btn ghost small" href={backHref}>Back to planning</a></div>}

      <div className="topbar slim"><Brand theme={v.themeId} palette={palette} /></div>
      <header>
        <p className="eyebrow accent" style={{ margin: 0 }}>{v.theme.name}</p>
        <h1 style={{ marginTop: 8 }}>{v.title}</h1>
        {v.opened && <div className="tally" aria-live="polite">
          <span><b>{v.dates.filter((d) => d.unlocked).length}</b>of {v.dates.length} opened</span>
          <span><b>{v.points}</b>points</span>
        </div>}
        {v.opened && <Rank points={v.points} max={v.maxPoints} />}
        {v.opened && (v.guessTally?.planner > 0 || v.guessTally?.partner > 0) && (
          <p className="small guess-tally">🏆 Guess-offs: <b>{v.names?.planner || 'Player 1'} {v.guessTally.planner}</b> · <b>{v.names?.partner || 'Player 2'} {v.guessTally.partner}</b></p>)}
      </header>

      <div className="row" style={{ alignItems: 'flex-end', flexWrap: 'nowrap', margin: '12px 0 24px' }}>
        <button type="button" {...hold} onClick={() => { const [m, l] = POKES[Math.floor(Math.random() * POKES.length)]; react(m, l, 1400); }} style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer' }} aria-label="High five Mallow">
          <Mascot theme={v.themeId} palette={palette} mood={mood} />
          {mem && <span className="stamp-mascot" aria-hidden="true"><Mascot theme={v.themeId} palette={palette} mood="cheer" /></span>}
        </button>
        <div className="speech" key={say} role="status">{say}</div>
      </div>

      {!v.opened ? (
        <section className={`card stack envelope locked ${shake === 'opener' ? 'shake' : ''}`}>
          <p className="eyebrow">A sealed letter</p>
          <p className="serif rich" style={{ fontSize: '1.25rem', lineHeight: 1.45 }}>{v.opener.teaser}</p>
          <GuessForm onGuess={(w) => guess('opener', w)} label="Your answer" />
        </section>
      ) : (
        <div className="stack">
          {!preview && token && <Nudges token={token} pushKey={pushKey} onChange={(on) => on && react('love', "I'll tap you when it's time.", 2200)} />}
          {!preview && token && <div className="save-place"><EmailLink api={`/api/s/${token}/email`} compact title="🔖 Save my place" blurb="Email + a code to get back here on any device." /></div>}
          {preview && plannerToken && v.dates.length > 1 && <ClueTweak plannerToken={plannerToken} all onView={setV} />}
          {v.dates.map((d) => (
            <div key={d.date} className="stack" style={{ gap: 8 }}>
            <DateCard d={d} now={now} tz={v.timezone} shake={shake === d.date} isNext={next?.date === d.date}
              onGuess={(w) => guess(d.date, w)}
              onHint={async () => { const j = await call('hint', { date: d.date }); if (j?.ok) react('think', 'Fine, fine. A little nudge.', 2400); }}
              onThink={() => mood === 'idle' && react('think', 'Ooh, what could it be...', 2600)}
              onChallenge={async (i) => { const j = await call('challenge', { date: d.date, index: i }); if (j?.ok) react('cheer', 'Points!', 1200); }}
              onProof={async (i, file) => { react('think', 'Ooh, let me see...', 4000); const m = await mem.add(file, { date: d.date, challenge: i }); if (m) { react('wow', 'Proof accepted! Points!', 2200); setBurst((b) => b + 1); const r = await fetch(`/api/s/${token}`); if (r.ok) setV(await r.json()); } else react('oops', 'That upload didn’t go through.'); }}
              proofBusy={!!mem.busy} canProof={!preview && !!token} names={v.names}
              onGuessOff={async (id, payload) => { const j = await call('guessoff', { date: d.date, id, ...payload }); if (!j) return false; if (!j.ok) { react('oops', j.error ?? 'Hmm, try again.'); return false; }
                const g = j.view.dates.find((x) => x.date === d.date)?.guessOffs?.find((x) => x.id === id);
                if (g?.winners) { react('wow', g.winners.length === 2 ? 'A dead heat! Points for both.' : `${(j.view.names?.[g.winners[0]]) || 'Someone'} takes it!`, 2600); setBurst((b) => b + 1); }
                else react('think', 'Locked in. Your turn, other half!', 2000); return true; }}
              onVerdict={async (verdict) => { const j = await call('verdict', { date: d.date, verdict }); if (j?.ok) react(verdict === 'more' ? 'love' : 'think', verdict === 'more' ? 'Noted! More of that coming up.' : 'Got it. I’ll steer away from that.', 2400); }} />
            {preview && plannerToken && <ClueTweak plannerToken={plannerToken} date={d.date} onView={setV} />}
            </div>
          ))}
          {v.opened && v.favours && <FavourShop f={v.favours} names={v.names} act={async (payload, cheer) => {
            const j = await call('favour', payload); if (!j) return false;
            if (!j.ok) { react('oops', j.error ?? 'Hmm, try again.'); return false; }
            if (cheer) { react(payload.action === 'buy' ? 'giggle' : 'cheer', cheer, 2600); if (payload.action === 'buy') setBurst((b) => b + 1); }
            return true; }} />}
          {v.finale && <section className="card reveal" style={{ textAlign: 'center' }}>
            <p className="eyebrow">The last letter</p>
            <p className="serif rich" style={{ fontSize: '1.2rem' }}>{v.finale.text}</p>
            <p className="muted">{v.finale.nextSeasonTeaser}</p>
            <p className="score">{v.points} points · {rankFor(v.points, v.maxPoints).emoji} {rankFor(v.points, v.maxPoints).name}</p>
          </section>}
          {!preview && token && <Memories mem={mem} dates={v.dates.filter((d) => d.unlocked)} />}
          {!preview && token && v.dates.some((d) => d.solved) && <Feedback url={`/api/s/${token}/feedback`} who="you two" />}
          {!preview && token && <CoupleAsk token={token} open={asking} onOpen={() => setAsking(true)} onClose={() => setAsking(false)} onMood={(m) => react(m, m === 'love' ? 'Thank you! The team will see that.' : m === 'think' ? 'Hmm, let me think…' : '', 2000)} />}
          {!preview && token && <p className="small muted" style={{ textAlign: 'center' }}><a suppressHydrationWarning href={typeof window === 'undefined' ? `/cal/${token}.ics` : `webcal://${window.location.host}/cal/${token}.ics`}>📅 Add to my calendar</a></p>}
        </div>
      )}
    </main>
  );
}

const LADDER_NAMES = { cipher: 'code', cryptic: 'cryptic', easy: 'easy' };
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

// Hard to easy: the three steps of a date's puzzle, with what each is worth.
function Ladder({ d, now, tz }) {
  const steps = ['cipher', 'cryptic', 'easy'];
  const at = steps.indexOf(d.solved ? d.solvedStage : d.stage);
  return (
    <ol className="ladder" aria-label="Clue steps, hardest first">
      {steps.map((k, i) => (
        <li key={k} className={i === at ? 'now' : i < at ? 'past' : ''} aria-current={i === at ? 'step' : undefined}>
          <b>{d.stagePoints[k]}</b>
          <span>{k === 'cipher' ? 'Code' : k === 'cryptic' ? 'Cryptic' : 'Easy'}</span>
          <small>{i < at || (i === at && d.stage !== 'sealed') ? (i === at ? (d.solved ? 'solved' : 'now') : 'passed') : whenLabel(d.times[k], now, tz)}</small>
        </li>
      ))}
    </ol>
  );
}

function GuessForm({ onGuess, onFocus, label, length }) {
  const [w, setW] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form className="stack" onSubmit={async (e) => { e.preventDefault(); if (!w.trim()) return; setBusy(true); await onGuess(w); setBusy(false); setW(''); }}>
      {length ? <div className="letters" aria-label={`${length} letters`}>{Array.from({ length }, (_, i) => <span key={i} />)}</div> : null}
      <div className="row" style={{ flexWrap: 'nowrap' }}>
        <label className="sr" htmlFor={label} style={{ position: 'absolute', left: -9999 }}>{label}</label>
        <input id={label} onFocus={onFocus} value={w} onChange={(e) => setW(e.target.value)} placeholder="One word" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={40} />
        <button className="btn" disabled={busy || !w.trim()}>Unlock</button>
      </div>
    </form>
  );
}

function DateCard({ d, now, tz, shake, isNext, onGuess, onHint, onChallenge, onThink, onProof, proofBusy, canProof, onVerdict, names, onGuessOff }) {
  const wait = !d.open ? countdown(d.sequence && d.times ? d.times.cipher : d.opensAt, now) : null;
  return (
    <section className={`card stack envelope date ${isNext ? 'next' : ''} ${!isNext && !d.unlocked ? 'later' : ''} ${d.unlocked ? 'reveal' : 'locked'} ${shake ? 'shake' : ''}`} aria-label={fmtDate(d.date)}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <p className="eyebrow" style={{ margin: 0 }}>{fmtDate(d.date)} · {t12(d.start)}</p>
        {d.unlocked ? <span className="pill ok">Opened</span> : d.solved ? <span className="pill ok">Solved</span> : d.open ? <span className="pill">Ready to solve</span> : <span className="pill">Opens in {wait ?? 'a moment'}</span>}
      </div>
      <p className="serif rich teaser" style={{ fontSize: '1.2rem', lineHeight: 1.45, margin: 0 }}>{d.teaser}</p>
      {d.weather && (d.weather.text || d.weather.range) && !d.over && (
        <p className={`wear ${d.weather.text ? 'heads-up' : ''}`}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {d.weather.kind === 'wet' ? <><path d="M3 12a9 9 0 0 1 18 0z" /><path d="M12 12v6a2 2 0 0 0 4 0" /></> : <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>}
          </svg>
          <span>{d.weather.range && <strong>{d.weather.range}. </strong>}{d.weather.text ?? 'Looks comfortable.'}</span>
        </p>
      )}

      {d.sequence && !d.unlocked && <Ladder d={d} now={now} tz={tz} />}
      {d.sequence && d.solved && !d.unlocked && (
        <p className="note" style={{ margin: 0 }}>Solved at the {LADDER_NAMES[d.solvedStage]} stage, +{d.stagePoints[d.solvedStage]} points. Where you’re going unlocks at 7am {weekday(d.date)}. Keep {t12(d.start)} to {t12(d.end)} free.</p>
      )}
      {d.open && !d.solved && <>
        {d.sequence && d.cipher && d.stage === 'cipher' && (
          <div className="cipher">
            <p className="eyebrow" style={{ margin: '0 0 6px' }}>Coded message · {d.cipher.name}</p>
            <p className="cipher-text mono" aria-label="Coded answer">{d.cipher.text}</p>
            <p className="small muted" style={{ margin: 0 }}>{d.cipher.key}</p>
          </div>
        )}
        {d.clue && <div><p className="eyebrow" style={{ margin: '0 0 6px' }}>{d.sequence ? 'The cryptic clue' : 'The clue'}</p><p className="rich" style={{ margin: 0 }}>{d.clue}</p></div>}
        {d.sequence && d.cipher && d.stage !== 'cipher' && (
          <details className="small"><summary>See the coded message again</summary><p className="mono" style={{ margin: '6px 0 2px' }}>{d.cipher.text}</p><p className="muted" style={{ margin: 0 }}>{d.cipher.key}</p></details>
        )}
        {d.hint ? <p className="small rich" style={{ margin: 0 }}><strong>{d.sequence ? 'Easy clue:' : 'Hint:'}</strong> {d.hint}</p>
          : d.sequence ? (d.stage === 'cryptic' && <button type="button" className="btn ghost small" style={{ alignSelf: 'flex-start' }} onClick={onHint}>Show the easy clue now (worth 5 instead of 10)</button>)
          : <button type="button" className="btn ghost small" style={{ alignSelf: 'flex-start' }} onClick={onHint}>Need a hint? (−2 points)</button>}
        <GuessForm onGuess={onGuess} onFocus={onThink} label={`Answer for ${d.date}`} length={d.answerLength} />
      </>}
      {!d.open && isNext && <p className="note">Keep {t12(d.start)} to {t12(d.end)} free. {d.sequence ? 'A coded message arrives two days before.' : 'The clue arrives at 7am that day.'}</p>}

      {d.unlocked && <>
        <div className="stack">{d.stops.map((s, i) => (
          <div className="stop" key={i}>
            <strong>{t12(s.arrive)} · {s.name}</strong>
            <div className="small muted">{s.address}{s.mapsUrl && <> · <a href={s.mapsUrl} target="_blank" rel="noreferrer">Directions</a></>}</div>
            <div className="small">{s.whatToDo}{s.optionalSpend && <em className="muted"> Buying something here is up to you.</em>}</div>
          </div>
        ))}</div>
        {d.challenges.length > 0 && <div><p className="eyebrow" style={{ margin: '4px 0 8px' }}>Challenges</p>
          <div className="stack">{d.challenges.map((c, i) => (
            c.capture ? (
              <div className={`check capture${c.bonus ? ' bonus' : ''}`} key={i}>
                <span>{c.bonus && <span className="pill bonus-pill">Bonus spot</span>} {c.text} <span className="pill">{c.points} pts</span>
                  {c.bonus?.mapsUrl && <> <a className="small" href={c.bonus.mapsUrl} target="_blank" rel="noreferrer">Map</a></>}</span>
                {c.done ? <span className="pill ok">Proof in</span>
                  : canProof && <PickFile accept={c.capture === 'video' ? 'video/*' : 'image/*'} onFile={(f) => onProof(i, f)} disabled={proofBusy}>{proofBusy ? 'Uploading…' : c.capture === 'video' ? 'Add the video' : 'Add the photo'}</PickFile>}
              </div>
            ) : <label className="check" key={i}><input type="checkbox" checked={c.done} onChange={() => onChallenge(i)} /><span>{c.text} <span className="pill">{c.points} pts</span></span></label>
          ))}</div></div>}
        {d.guessOffs?.length > 0 && <div><p className="eyebrow" style={{ margin: '4px 0 8px' }}>Guess-offs · closest wins</p>
          <div className="stack">{d.guessOffs.map((g) => <GuessOff key={g.id} g={g} names={names}
            onGuess={(who, value) => onGuessOff(g.id, { who, value })} onSettle={(value) => onGuessOff(g.id, { settle: true, value })} />)}</div></div>}
        {d.over && (
          <div className="verdict">
            <p className="small" style={{ margin: 0 }}><strong>How was it?</strong> {d.verdict ? <span className="muted">Thanks, noted.</span> : 'Shall Mallow plan more dates like this one?'}</p>
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="chip" aria-pressed={d.verdict === 'more'} onClick={() => onVerdict(d.verdict === 'more' ? null : 'more')}>More of this</button>
              <button type="button" className="chip" aria-pressed={d.verdict === 'less'} onClick={() => onVerdict(d.verdict === 'less' ? null : 'less')}>Less of this</button>
            </div>
          </div>
        )}
      </>}
    </section>
  );
}

// How toasted Mallow is: the couple's rank this month and how far to the next one.
function Rank({ points, max }) {
  const r = rankFor(points, max);
  return (
    <div className="rank" aria-label={`Rank: ${r.name}`}>
      <div className="rank-row"><span className="rank-name">{r.emoji} {r.name}</span>
        <span className="small muted">{r.next ? `${r.toNext} pts to ${r.next.name}` : r.line}</span></div>
      <div className="rank-track" aria-hidden="true">{RANKS.map((x, i) => <i key={x.name} data-on={i <= r.index || undefined} style={i === r.index + 1 ? { '--fill': `${r.pct}%` } : undefined} />)}</div>
    </div>
  );
}
