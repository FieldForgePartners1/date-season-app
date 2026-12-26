'use client';
// One page for both people on a "Pick a spot for us" link. What shows depends on the stage:
// invite → time → pick → confirmed → after. Refreshing restores the stage; while one person waits
// on the other, the page checks for changes every 15 seconds.
import { useEffect, useRef, useState } from 'react';
import useCopy from './useCopy';
import MeetFun from './MeetFun';
import { PrefsFields, usePrefs, whenText, windowText, clock, dollars, post, HolidayLine } from './MeetForm';

const money = ([lo, hi]) => `$${lo}–${hi}`;

function useMeet(token, initial) {
  const [v, setV] = useState(initial);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const act = async (data) => {
    setBusy(true); setErr('');
    const j = await post(`/api/meet/${token}`, data);
    setBusy(false);
    if (j.view) setV(j.view);
    if (j.error) setErr(j.error);
    return j;
  };
  const waiting = v.stage === 'invite' || (v.stage === 'time' && v.time.mine) || (v.stage === 'pick' && v.accept.me && !v.accept.them) || v.stage === 'confirmed';
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(async () => {
      if (document.hidden) return;
      const r = await fetch(`/api/meet/${token}`, { cache: 'no-store' }).catch(() => null);
      if (r?.ok) setV(await r.json());
    }, 15000);
    return () => clearInterval(t);
  }, [waiting, token]);
  return { v, err, busy, act, setErr };
}

function Share({ v, origin, fresh }) {
  const url = `${origin}/m/${v.invite}`;
  const soon = (Date.parse(`${v.time.date}T12:00:00Z`) - Date.now()) / 864e5 < 6;
  const when = (v.time.starts ? windowText(v.time.date, v.time.from, v.time.until).replace(', free', ',') : whenText(v.time.date, v.time.time)).replace(/:00 /g, ' ');
  const msg = v.time.starts
    ? `I’m free ${soon ? when.replace(/, \w+ \d+/, '') : when}. Pick a time that works and Mallow will pick a place for us.`
    : `Free ${soon ? when.replace(/, \w+ \d+/, '') : when}? Add what works for you and Mallow will pick a place for us.`;
  const { copy, copied, failed } = useCopy(); // the link on its own
  const whole = useCopy(); // the message with the link in it
  const linkRef = useRef(null), msgRef = useRef(null);
  // Many desktop browsers have no share sheet. There, copying is the action, not a button that does nothing.
  const [canShare, setCanShare] = useState(false);
  useEffect(() => setCanShare(typeof navigator.share === 'function'), []);
  const share = async () => {
    try { await navigator.share({ text: msg, url }); } catch (e) { if (e?.name !== 'AbortError') whole.copy(`${msg} ${url}`, msgRef.current); }
  };
  return (
    <section className="card stack" aria-labelledby="sh-h">
      <h2 id="sh-h" style={{ margin: 0 }}>{fresh ? 'Send this to them' : 'Not sent it yet?'}</h2>
      <p ref={msgRef} className="meet-share">{msg}<br /><span ref={linkRef} className="small muted" style={{ wordBreak: 'break-all' }}>{url}</span></p>
      <div className={canShare ? 'meet-actions' : 'row'}>
        {canShare && <button className="btn" type="button" onClick={share}>Share link</button>}
        <button className={`btn ${canShare ? 'ghost' : ''}`} type="button" onClick={() => copy(url, linkRef.current)}>{copied ? 'Link copied' : 'Copy link'}</button>
      </div>
      <button className="linkish small" type="button" style={{ alignSelf: 'flex-start' }} onClick={() => whole.copy(`${msg} ${url}`, msgRef.current)}>{whole.copied ? 'Message copied' : 'Copy the whole message'}</button>
      {(copied || failed || whole.copied || whole.failed) && <p className="small" role="status">{copied || whole.copied ? 'Copied. Paste it into a message to them. This page updates when they answer.' : 'Your browser blocked copying. It’s highlighted above: copy it from there.'}</p>}
      <p className="small muted" style={{ margin: 0 }}>This page is yours. Keep it to check back: it’s not the link you send.</p>
    </section>
  );
}

// Solo: the words to send, written as their own idea. A map link to the place, never a link to Mallow.
const ASK = { coffee: 'Want to get coffee at', sweet: 'Want to get something sweet at', food: 'Want to grab a bite at', drinks: 'Want to get a drink at' };
function Suggest({ v }) {
  const p = v.pick;
  const { copy, copied, failed } = useCopy();
  const ref = useRef(null);
  const msg = `${v.them.name ? `Hey ${v.them.name}! ` : ''}${ASK[p.kind] ?? 'Want to meet at'} ${p.sayName} on ${whenText(v.time.date, v.time.time)}?`;
  const where = p.venue.mapsUrl || p.venue.address;
  return (
    <div className="stack" style={{ gap: 10 }}>
      <strong id="sg-h">Suggest it yourself</strong>
      <p ref={ref} className="meet-share" aria-labelledby="sg-h">{msg}{where && <><br /><span className="small muted" style={{ wordBreak: 'break-all' }}>{where}</span></>}</p>
      <button className="btn" type="button" style={{ alignSelf: 'flex-start' }} onClick={() => copy(where ? `${msg} ${where}` : msg, ref.current)}>{copied ? 'Message copied' : 'Copy message'}</button>
      <p className="small muted" role="status" style={{ margin: 0 }}>{failed ? 'Your browser blocked copying. It’s highlighted above: copy it from there.' : 'Change the words so it sounds like you. It doesn’t mention Mallow.'}</p>
    </div>
  );
}

// Solo: they said "can we do 7 instead?"
function SoloChange({ v, act, busy }) {
  const [t, setT] = useState({ date: v.time.date, time: v.time.time });
  return (
    <details className="small">
      <summary>They’d like another time or place?</summary>
      <form className="stack" style={{ marginTop: 10, gap: 10 }} onSubmit={(e) => { e.preventDefault(); act({ action: 'time', ...t }); }}>
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <input type="date" aria-label="Day" value={t.date} onChange={(e) => setT({ ...t, date: e.target.value })} />
          <input type="time" aria-label="Time" step={900} value={t.time} onChange={(e) => setT({ ...t, time: e.target.value })} style={{ maxWidth: 140 }} />
        </div>
        <div className="row">
          <button className="btn small ghost" disabled={busy}>{busy ? 'Checking…' : 'Change the time'}</button>
          {v.picksLeft > 0 && <button type="button" className="btn small ghost" disabled={busy} onClick={() => act({ action: 'another', round: v.pick.round })}>Pick another spot</button>}
        </div>
        <p className="muted" style={{ margin: 0 }}>If this place isn’t open then, Mallow finds another.</p>
      </form>
    </details>
  );
}

function Invited({ v, act, busy, err }) {
  const [p, set] = usePrefs({});
  const [timeOk, setTimeOk] = useState(true);
  const win = v.time.starts;
  const [start, setStart] = useState(win ? null : v.time.time);
  const [counter, setCounter] = useState({ date: v.time.date, time: v.time.time });
  return (
    <form className="card stack" onSubmit={(e) => { e.preventDefault(); act({ action: 'prefs', ...p, timeOk, counter, start }); }}>
      <div className="stack" style={{ gap: 4 }}>
        <p className="eyebrow accent" style={{ margin: 0 }}>{v.them.name ? `${v.them.name} wants` : 'They want'} to meet</p>
        <h1 style={{ margin: 0 }}>{win ? windowText(v.time.date, v.time.from, v.time.until) : whenText(v.time.date, v.time.time)}</h1>
        <p className="muted" style={{ margin: 0 }}>{win ? 'Pick a start time, ' : ''}{v.oneArea ? (win ? 'say' : 'Say') + ' what you’re in the mood for' : (win ? 'add' : 'Add') + ' what works for you'}{win ? ',' : ''} and Mallow picks a place for you both.</p>
        {v.plan && <p style={{ margin: 0 }}>Within {v.plan.travel} minutes of <strong>{v.plan.area}</strong>, up to {dollars(v.plan.budget)} each.</p>}
        <HolidayLine date={timeOk ? v.time.date : counter.date} />
      </div>
      <div className="field">
        <span className="lbl" id="l-time">{win ? 'When should you meet?' : 'Does that time work?'}</span>
        <div className="chips" role="radiogroup" aria-labelledby="l-time">
          {win ? win.map((t) => <button key={t} type="button" role="radio" className="chip" aria-checked={timeOk && start === t} aria-pressed={timeOk && start === t} onClick={() => { setTimeOk(true); setStart(t); }}>{clock(t)}</button>)
            : <button type="button" role="radio" className="chip" aria-checked={timeOk} aria-pressed={timeOk} onClick={() => setTimeOk(true)}>That works</button>}
          <button type="button" role="radio" className="chip" aria-checked={!timeOk} aria-pressed={!timeOk} onClick={() => setTimeOk(false)}>{win ? 'None of these work' : 'Suggest another'}</button>
        </div>
        {!timeOk && (
          <div className="row" style={{ flexWrap: 'nowrap', marginTop: 10 }}>
            <input type="date" aria-label="Day" min={new Date().toLocaleDateString('en-CA')} value={counter.date} onChange={(e) => setCounter({ ...counter, date: e.target.value })} />
            <input type="time" aria-label="Time" step={900} value={counter.time} onChange={(e) => setCounter({ ...counter, time: e.target.value })} style={{ maxWidth: 140 }} />
          </div>
        )}
      </div>
      <PrefsFields v={p} set={set} guest={v.oneArea} twoAreas={!v.oneArea} />
      {err && <p className="pill bad" role="alert" style={{ display: 'block' }}>{err}</p>}
      <button className="btn" disabled={busy || (timeOk && !start)}>{busy ? 'Finding a spot…' : timeOk ? (start ? `Meet at ${clock(start)}: pick our spot` : 'Pick a start time first') : 'Send my time'} <span className="arrow" aria-hidden="true">→</span></button>
      <p className="small muted" style={{ margin: 0 }}>{v.oneArea ? 'No account needed.' : 'No account. Your area and budget stay private.'}</p>
    </form>
  );
}

function TimeStep({ v, act, busy }) {
  const [edit, setEdit] = useState(false);
  const [t, setT] = useState({ date: v.time.date, time: v.time.time });
  const who = v.them.name ?? 'They';
  if (v.time.mine) {
    return (
      <section className="card stack">
        <h1 style={{ margin: 0 }}>Waiting on {v.them.name ?? 'them'}</h1>
        <p className="muted" style={{ margin: 0 }}>You suggested <strong>{whenText(v.time.date, v.time.time)}</strong>. Once they say yes, Mallow picks the spot.</p>
      </section>
    );
  }
  return (
    <section className="card stack">
      <p className="eyebrow accent" style={{ margin: 0 }}>A different time</p>
      <h1 style={{ margin: 0 }}>{who} suggested {whenText(v.time.date, v.time.time)}</h1>
      {!edit ? (
        <div className="meet-actions">
          <button className="btn" disabled={busy} onClick={() => act({ action: 'time', accept: true })}>{busy ? 'Finding a spot…' : 'Works for me'}</button>
          <button className="btn ghost" onClick={() => setEdit(true)}>Suggest another</button>
        </div>
      ) : (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); act({ action: 'time', ...t }); }}>
          <div className="row" style={{ flexWrap: 'nowrap' }}>
            <input type="date" aria-label="Day" value={t.date} onChange={(e) => setT({ ...t, date: e.target.value })} />
            <input type="time" aria-label="Time" step={900} value={t.time} onChange={(e) => setT({ ...t, time: e.target.value })} style={{ maxWidth: 140 }} />
          </div>
          <button className="btn" disabled={busy}>Send this time</button>
        </form>
      )}
    </section>
  );
}

function Card({ v, children }) {
  const p = v.pick;
  return (
    <section className={`card raised stack meet-card${v.stage === 'confirmed' ? ' meet-done' : ''}`} aria-labelledby="pk-h">
      <div className="meet-status">
        {v.stage === 'pick' && <span className="pill">Pick {p.round}{p.askedBy && !v.solo ? ' · a new one' : ''}</span>}
        {v.stage !== 'pick' && <span className="pill ok">{v.solo && v.stage !== 'after' ? 'Your spot' : 'It’s set'}</span>}
        <span className="pill">{p.kindLabel}</span>
      </div>
      <div>
        <h2 id="pk-h" className="meet-venue">{p.venue.name}</h2>
        <p className="small muted" style={{ margin: '4px 0 0' }}>{p.venue.address}</p>
      </div>
      <dl className="meet-facts">
        <dt>When</dt><dd>{whenText(v.time.date, v.time.time)} · until about {v.ends}</dd>
        <dt>Spend</dt><dd>About {money(p.est)} per person</dd>
        {v.plan ? <><dt>Distance</dt><dd>About {p.minutes} min by car from {v.plan.area}</dd></>
          : <><dt>Your trip</dt><dd>About {p.minutes} min by car{p.theirMinutes != null ? `. Theirs: about ${p.theirMinutes}` : ''}</dd></>}
        <dt>Hours</dt><dd>{p.venue.hoursThatDay}</dd>
      </dl>
      <p style={{ margin: 0 }}>{p.why}</p>
      {p.checks.length > 0 && <ul className="meet-checks">{p.checks.map((c) => <li key={c}>{c}</li>)}</ul>}
      {children}
    </section>
  );
}

function PickStep({ v, act, busy }) {
  const p = v.pick;
  const them = v.them.name ?? 'They';
  const line = p.back ? (v.solo ? 'Back to this one. Only you see this page.' : p.askedBy === 'me' ? 'Back to this one. You’ll both need to say yes again.' : `${them} went back to this one. You’ll both need to say yes again.`)
    : v.solo ? 'Here’s a spot. Only you see this page.' : v.accept.me ? `You said yes. Waiting on ${v.them.name ?? 'them'}.`
    : v.accept.them ? `${them} said this works. Your call.`
    : p.askedBy === 'them' ? `${them} asked for a different spot. Here’s the new one.`
    : p.askedBy === 'me' ? 'Here’s a different spot. You’ll both need to say yes again.'
    : 'Here’s Mallow’s pick for you both.';
  return (
    <Card v={v}>
      <p className="note" role="status" style={{ fontSize: '.95rem' }}>{line}</p>
      <div className="meet-actions">
        <button className="btn" disabled={busy || v.accept.me} onClick={() => act({ action: 'yes', round: p.round })}>{v.accept.me ? 'You’re in' : v.solo ? 'Use this spot' : 'Works for me'}</button>
        <button className="btn ghost" disabled={busy || v.picksLeft <= 0} onClick={() => act({ action: 'another', round: p.round })}>{busy ? 'Looking…' : 'Pick another spot'}</button>
      </div>
      {v.prev && <button type="button" className="linkish small" style={{ alignSelf: 'flex-start' }} disabled={busy} onClick={() => act({ action: 'back', round: p.round })}>Go back to {v.prev.name}</button>}
      <a className="small" href={p.directions} target="_blank" rel="noopener">See it on a map ↗</a>
    </Card>
  );
}

function Remind({ v, act, busy }) {
  const [email, setEmail] = useState('');
  if (v.remind) {
    return v.remind.sent ? null : (
      <p className="small" style={{ margin: 0 }}>We’ll email <strong>{v.remind.to}</strong> once, after you meet. <button type="button" className="linkish" onClick={() => act({ action: 'remind', email: null })}>Don’t</button></p>
    );
  }
  return (
    <form className="meet-remind stack" onSubmit={(e) => { e.preventDefault(); act({ action: 'remind', email }); }}>
      <label htmlFor="m-email" style={{ margin: 0 }}>Want a nudge after?</label>
      <div className="row" style={{ flexWrap: 'nowrap', gap: 8 }}>
        <input id="m-email" type="email" inputMode="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        <button className="btn small ghost" disabled={busy}>Remind me</button>
      </div>
      <p className="small muted" style={{ margin: 0 }}>One email after you meet, asking how it went. Then we delete your address.{v.solo ? '' : ' They never see it.'}</p>
    </form>
  );
}

const FACES = [[1, '😞', 'Not good'], [2, '🙁', 'Meh'], [3, '😐', 'Okay'], [4, '🙂', 'Good'], [5, '😍', 'Loved it']];

function Survey({ act, busy }) {
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); act({ action: 'survey', rating, text }); }}>
      <strong id="sv-h">How’s Mallow?</strong>
      <div className="faces" role="radiogroup" aria-labelledby="sv-h">
        {FACES.map(([n, f, l]) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} of 5: ${l}`} className="face" onClick={() => setRating(n)}>
            <span aria-hidden="true">{f}</span><span className="small">{l}</span>
          </button>
        ))}
      </div>
      <div>
        <label htmlFor="sv-t" className="small">What would make it better? <span className="muted">(optional)</span></label>
        <textarea id="sv-t" rows={3} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} placeholder="The spot, the questions, anything" />
      </div>
      <button className="btn" disabled={busy || !rating}>Send</button>
    </form>
  );
}

// The $19 add-on: up to two more stops after the first. Either person asks; the other says yes.
function Longer({ v, act, busy }) {
  const L = v.longer;
  const list = L && (
    <ol className="meet-stops">
      <li><b>{v.starts}</b> {v.pick.venue.name}</li>
      {L.stops.map((s) => (
        <li key={s.venue.id}><b>{s.at}</b> {s.venue.name} <span className="small muted">· {s.kindLabel.toLowerCase()}, {s.hop}, about ${s.est[0]}–{s.est[1]} each</span>
          {s.venue.mapsUrl && <> <a className="small" href={s.venue.mapsUrl} target="_blank" rel="noopener">Map</a></>}</li>
      ))}
    </ol>
  );
  if (!L) return (
    <div className="meet-longer stack">
      <p style={{ margin: 0 }}><strong>Going well? Make it a longer date.</strong> <span className="pill">+${v.prices.longer} · free in the pilot</span></p>
      <p className="small muted" style={{ margin: 0 }}>Mallow adds up to two more stops near {v.pick.venue.name}, each open after you finish, {v.solo ? 'inside your budget. Handy to have in your pocket.' : <>inside {v.oneArea ? 'the budget' : 'both budgets'}. {v.them.name ? `${v.them.name} has` : 'They have'} to say yes too.</>}</p>
      <button type="button" className="btn small ghost" disabled={busy} onClick={() => act({ action: 'longer' })}>Plan more stops</button>
    </div>
  );
  if (L.agreed) return (
    <div className="meet-longer stack">
      <p style={{ margin: 0 }}><strong>{v.solo ? 'If it’s going well:' : 'It’s a longer date.'}</strong> Until about {v.ends}.</p>
      {list}
      <button type="button" className="linkish small" disabled={busy} onClick={() => act({ action: 'longerNo' })}>Back to just the first spot</button>
    </div>
  );
  return (
    <div className="meet-longer stack">
      <p style={{ margin: 0 }}><strong>{L.askedBy === 'me' ? `Waiting on ${v.them.name || 'them'} to say yes to more stops.` : `${v.them.name || 'They'} would like to make it longer.`}</strong></p>
      {list}
      {L.askedBy === 'me'
        ? <button type="button" className="linkish small" disabled={busy} onClick={() => act({ action: 'longerNo' })}>Cancel</button>
        : <div className="meet-actions">
            <button type="button" className="btn small" disabled={busy} onClick={() => act({ action: 'longerYes' })}>Yes, make it longer</button>
            <button type="button" className="btn small ghost" disabled={busy} onClick={() => act({ action: 'longerNo' })}>Keep it short</button>
          </div>}
    </div>
  );
}

function Done({ v, act, busy, token, mailOn }) {
  const p = v.pick;
  return (
    <Card v={v}>
      {v.solo ? <Suggest v={v} /> : <p style={{ margin: 0 }}><strong>You’re both in.</strong> See you at {p.venue.name}.</p>}
      <div className="meet-actions">
        <a className={`btn ${v.solo ? 'ghost' : ''}`} href={`/api/meet/${token}/ics`}>Add to calendar</a>
        <a className="btn ghost" href={p.directions} target="_blank" rel="noopener">Get directions</a>
      </div>
      {v.solo && <SoloChange key={`${v.time.date}${v.time.time}`} v={v} act={act} busy={busy} />}
      <p className="small muted" style={{ margin: 0 }}>Meeting someone new? Tell a friend where you’ll be.</p>
      {(v.canLonger || v.longer) && <Longer v={v} act={act} busy={busy} />}
      {!v.solo && <MeetFun seed={`${v.time.date}|${p.venue.name}`} />}
      {mailOn && <Remind v={v} act={act} busy={busy} />}
    </Card>
  );
}

// Once the time has passed: the one question left, first. The plan itself is history, so it's one line.
function After({ v, act, busy }) {
  const p = v.pick;
  return (
    <section className="card raised stack" aria-labelledby="af-h">
      <div>
        <h1 id="af-h" style={{ margin: 0 }}>{v.met.me == null ? 'Did you meet?' : v.survey ? 'Thank you. That helps a lot.' : v.met.me ? 'Glad it happened.' : 'Thanks for telling us.'}</h1>
        <p className="muted" style={{ margin: '6px 0 0' }}>{p.venue.name}, {whenText(v.time.date, v.time.time)}. <a href={p.directions} target="_blank" rel="noopener">Map</a></p>
      </div>
      {v.met.me == null ? (
        <div className="meet-actions">
          <button className="btn" disabled={busy} onClick={() => act({ action: 'met', yes: true })}>We did</button>
          <button className="btn ghost" disabled={busy} onClick={() => act({ action: 'met', yes: false })}>Not this time</button>
        </div>
      ) : !v.survey ? <Survey act={act} busy={busy} />
        : v.met.me ? (
          <>
            <p className="muted" style={{ margin: 0 }}>Want the next one planned too? Mallow can plan a whole month of dates from real places near you.</p>
            <button className="btn" disabled={busy} onClick={async () => { const j = await act({ action: 'next' }); if (j.go) location.href = j.go; }}>Plan our next date <span className="arrow" aria-hidden="true">→</span></button>
          </>
        ) : <p className="muted" style={{ margin: 0 }}>You can <a href="/meet">start a new link</a> any time.</p>}
      {(v.canLonger || v.longer?.agreed) && <Longer v={v} act={act} busy={busy} />}
    </section>
  );
}

function NoneStep({ v, act, busy }) {
  const why = {
    apart: 'You two are too far apart for both travel limits.',
    travel: 'Nothing good is inside both of your travel limits.',
    budget: 'The good places nearby cost more than you both said you’re comfortable with.',
    hours: 'The places that fit are closed then.',
    quality: 'The places that fit don’t have enough good reviews yet.',
    kinds: 'Nothing matches what you’re both in the mood for.',
    seen: 'You’ve seen every place that fits.',
    busy: 'Mallow is busy right now.',
    empty: 'Mallow couldn’t find places near you both.',
  }[v.none] ?? 'Nothing fits both of you yet.';
  const soloWhy = {
    apart: 'Your town and theirs are too far apart for your travel limit.',
    travel: 'Nothing good is inside your travel limit.',
    budget: 'The good places nearby cost more than you said you’re comfortable with.',
    kinds: 'Nothing matches what you’re in the mood for.',
    empty: 'Mallow couldn’t find places nearby.',
  }[v.none];
  const oneWhy = v.plan && {
    travel: `Nothing good is within ${v.plan.travel} minutes of ${v.plan.area}.`,
    budget: `The good places near ${v.plan.area} cost more than ${dollars(v.plan.budget)} each.`,
    empty: `Mallow couldn’t find places near ${v.plan.area}.`,
  }[v.none];
  const next = v.solo ? 'Loosen your preferences below, or start again with another time.'
    : !v.oneArea ? 'Either of you can loosen your own preferences below. Neither of you sees the other’s.'
      : v.role === 'a' ? 'Change the place, distance or budget below.'
        : `Change what you’re in the mood for below, or ask ${v.them.name ?? 'them'} to change the place or budget.`;
  return (
    <section className="card stack">
      <h1 style={{ margin: 0 }}>{v.prev ? 'No other spot fits' : 'No spot fits yet'}</h1>
      <p style={{ margin: 0 }}>{oneWhy || (v.solo && soloWhy) || why} {v.none === 'busy' ? 'Try again in a bit.' : v.prev ? 'Go back to the last one, or loosen your preferences below for more to choose from.' : next}</p>
      {v.prev && <button className="btn" disabled={busy} onClick={() => act({ action: 'back' })}>Go back to {v.prev.name}</button>}
      {(v.none === 'seen' || v.none === 'busy') && <button className="btn ghost" disabled={busy} onClick={() => act({ action: 'retry' })}>{v.none === 'seen' ? 'Show the earlier picks again' : 'Try again'}</button>}
    </section>
  );
}

function EditMine({ v, act, busy, open }) {
  const [p, set] = usePrefs({ ...v.me, name: v.me?.name ?? '' });
  return (
    <details className="card" open={open}>
      <summary><strong>Change my preferences</strong> {!v.solo && !v.oneArea && <span className="small muted">only you see these</span>}</summary>
      <form className="stack" style={{ marginTop: 12 }} onSubmit={(e) => { e.preventDefault(); act({ action: 'prefs', ...p }); }}>
        <PrefsFields v={p} set={set} askName={false} solo={v.solo} guest={v.oneArea && v.role === 'b'} twoAreas={!v.oneArea} />
        <button className="btn" disabled={busy}>{busy ? 'Finding a spot…' : 'Save and pick again'}</button>
      </form>
    </details>
  );
}

export default function MeetClient({ token, initial, origin, fresh, mailOn }) {
  const { v, err, busy, act } = useMeet(token, initial);
  // The button is often far below the message, so bring the message to the reader.
  const errRef = useRef(null);
  useEffect(() => { if (err) errRef.current?.scrollIntoView({ block: 'center' }); }, [err]);
  const s = v.stage;
  const inForm = v.role === 'b' && s === 'invite'; // that form shows its error beside its own button
  return (
    <div className="stack">
      {err && !inForm && <p ref={errRef} className="pill bad" role="alert" style={{ display: 'block' }}>{err}</p>}
      {v.role === 'a' && s === 'invite' && (
        <>
          <section className="stack" style={{ gap: 4 }}>
            <p className="eyebrow accent" style={{ margin: 0 }}>{fresh ? 'Your link is ready' : 'Pick a spot for us'}</p>
            <h1 style={{ margin: 0 }}>{fresh ? 'Send them your link' : 'Waiting for their preferences'}</h1>
            <p className="muted" style={{ margin: 0 }}>For {v.time.starts ? windowText(v.time.date, v.time.from, v.time.until) : whenText(v.time.date, v.time.time)}. They pick a start time, say what they’re in the mood for, and Mallow picks one spot for you both.</p>
          </section>
          <Share v={v} origin={origin} fresh={fresh} />
        </>
      )}
      {v.role === 'b' && s === 'invite' && <Invited v={v} act={act} busy={busy} err={err} />}
      {s === 'time' && <TimeStep v={v} act={act} busy={busy} />}
      {s === 'pick' && <PickStep v={v} act={act} busy={busy} />}
      {s === 'confirmed' && <Done v={v} act={act} busy={busy} token={token} mailOn={mailOn} />}
      {s === 'after' && <After v={v} act={act} busy={busy} />}
      {s === 'none' && <NoneStep v={v} act={act} busy={busy} />}
      {v.me && ['pick', 'none'].includes(s) && <EditMine key={JSON.stringify(v.me)} v={v} act={act} busy={busy} open={s === 'none'} />}
    </div>
  );
}
