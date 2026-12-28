'use client';
import { useEffect, useRef, useState } from 'react';
import { words } from '../../../lib/labels';
import ToastMeter from '../../../components/ToastMeter';
import PlanCard from '../../../components/PlanCard';
import GiftCard from '../../../components/GiftCard';
import Brand from '../../../components/Brand';
import Mascot from '../../../components/Mascot';
import Confetti from '../../../components/Confetti';
import PlannerDate from '../../../components/PlannerDate';
import ChecksPanel from '../../../components/ChecksPanel';
import AboutUs from '../../../components/AboutUs';
import AskMallow, { useHold } from '../../../components/AskMallow';
import { Feedback } from '../../../components/Memories';
import AddToCalendar from '../../../components/AddToCalendar';
import Nudges from '../../../components/Nudges';
import EmailLink from '../../../components/EmailLink';
import PlanningProgress from '../../../components/PlanningProgress';
import ConfirmDialog from '../../../components/ConfirmDialog';
import useCopy from '../../../components/useCopy';
import { ANSWERS, readAnswers, nextDateHref } from '../../../lib/draft';
import TryThemes from '../../../components/TryThemes';
import { RememberMe, forget } from '../../../components/Remember';
import VerdictChips from '../../../components/VerdictChips';

const BUSY = ['new', 'shortlisting', 'drafting'];
const STATUS = {
  new: 'Starting', shortlisting: 'Scouting', drafting: 'Writing clues',
  'awaiting-draft': 'Waiting for clues (development mode)', ready: 'Ready for your review', live: 'Approved',
  failed: 'Something went wrong',
};
const fmtShort = (d) => new Date(`${d}T12:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

const list = (names) => names.map((x) => `“${x}”`).join(', ');

// One guest's personal link, with its own Copy button. Only the next one to send is filled.
function GuestLink({ name, url, next, onCopied }) {
  const { copy, copied, failed } = useCopy();
  const ref = useRef();
  return (
    <div className="row guest-link" style={{ flexWrap: 'nowrap', alignItems: 'center' }}>
      <strong style={{ minWidth: 84 }}>{name}</strong>
      <input ref={ref} readOnly value={url} aria-label={`Link for ${name}`} onFocus={(e) => e.target.select()} />
      <button className={`btn small ${next ? '' : 'ghost'}`} onClick={async () => { if (await copy(url, ref.current)) onCopied(); }}>{copied ? 'Copied' : failed ? 'Blocked' : 'Copy'}</button>
    </div>
  );
}

// Folds a finished step away, with its title still showing.
function Fold({ on, title, children }) {
  return on ? <details style={{ marginBottom: 20 }}><summary className="small" style={{ marginBottom: 12 }}>{title}</summary>{children}</details> : children;
}

export default function PlannerClient({ token, initial, theme, devDraft, pushKey, mailOn }) {
  const [v, setV] = useState(initial);
  const [err, setErr] = useState('');
  const [draft, setDraft] = useState('');
  const [burst, setBurst] = useState(0);
  const { copy, copied, failed: copyFailed } = useCopy();
  const [sentTo, setSentTo] = useState([]);
  const [confirming, setConfirming] = useState(''); // 'start-over' | 'delete'
  const [show, setShow] = useState(null); // a date to open and scroll to, from the weather banner
  const shareRef = useRef();
  const linkRef = useRef();
  const [origin, setOrigin] = useState('');
  useEffect(() => setOrigin(window.location.origin), []);

  // The answers behind this plan are kept on the phone that sent them, until there's a plan to show for it.
  const [canChange, setCanChange] = useState(false);
  useEffect(() => {
    try {
      const mine = !!readAnswers(localStorage.getItem(ANSWERS), token);
      if (mine && ['ready', 'live'].includes(v.status)) localStorage.removeItem(ANSWERS);
      setCanChange(mine && v.status === 'failed');
    } catch { /* private mode */ }
  }, [v.status, token]);

  // Poll while the season is being built, or a date is being fixed.
  const fixing = v.fixing?.length > 0;
  useEffect(() => {
    if (!BUSY.includes(v.status) && !fixing) return;
    const t = setInterval(async () => {
      const r = await fetch(`/api/p/${token}`, { cache: 'no-store' });
      if (r.ok) setV(await r.json());
    }, 2500);
    return () => clearInterval(t);
  }, [v.status, fixing, token]);

  // A date that failed its checks is fixed without being asked. The server decides what still needs it, and
  // does each date once; the count only stops this page asking forever if the server can't answer.
  const asks = useRef(0);
  useEffect(() => {
    if (!v.needsFix || fixing || asks.current >= 4) return;
    asks.current++;
    fetch(`/api/p/${token}/fix`, { method: 'POST' }).then(async (r) => { if (r.ok) setV(await r.json()); }).catch(() => {});
  }, [v.needsFix, fixing, token]);
  // What came of it, said once here. Each date's card keeps saying it.
  const [worked, setWorked] = useState(null);
  useEffect(() => { if (fixing) setWorked(v.fixing); }, [fixing]); // eslint-disable-line react-hooks/exhaustive-deps

  const post = async (path, bodyText) => {
    setErr('');
    try {
      const r = await fetch(`/api/p/${token}/${path}`, { method: 'POST', body: bodyText });
      const j = await r.json();
      if (!r.ok) { setErr(j.error ?? 'Something went wrong'); return null; }
      return j;
    } catch { setErr('Could not reach the server. Check your connection and try again.'); return null; }
  };
  const regenerate = async () => { const j = await post('generate', v.status === 'ready' ? JSON.stringify({ confirm: 'start-over' }) : undefined); if (j) setV({ ...v, status: j.status, error: null, stalled: false, restarted: v.restarted || v.stalled, startedAt: new Date().toISOString() }); };
  // A job that was cut off starts again by itself, once. After that it's the planner's call.
  useEffect(() => { if (v.stalled && !v.restarted) regenerate(); }, [v.stalled, v.restarted]); // eslint-disable-line react-hooks/exhaustive-deps
  // Send them the clues, or keep the plan to myself. Nothing goes out either way: this only decides whether a link exists.
  const setKeep = async (keep) => {
    setErr('');
    try {
      const r = await fetch(`/api/p/${token}/settings`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ keep }) });
      const j = await r.json();
      if (j.view) setV(j.view);
      if (!j.ok) setErr(j.error ?? 'Could not save.');
    } catch { setErr('Could not reach the server. Check your connection and try again.'); }
  };
  // Kept plans only: shared ones are rated on the couple's page.
  const setVerdict = async (date, verdict) => {
    setErr('');
    try {
      const r = await fetch(`/api/p/${token}/verdict`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ date, verdict }) });
      const j = await r.json();
      if (j.view) setV(j.view);
      if (!j.ok) setErr('Could not save that. Try again.');
    } catch { setErr('Could not reach the server. Check your connection and try again.'); }
  };
  const approve = async () => { const j = await post('approve'); if (j) { setV(j); setBurst((b) => b + 1); setTimeout(() => { shareRef.current?.scrollIntoView({ block: 'start' }); shareRef.current?.focus({ preventScroll: true }); }, 60); } };
  const removeAll = async () => {
    const r = await fetch(`/api/p/${token}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: 'delete' }) }).catch(() => null);
    if ((await r?.json().catch(() => null))?.ok) { forget(token); forget(v.coupleToken); window.location.href = '/?deleted=1'; } else { setConfirming(''); setToast('Could not delete. Try again.'); }
  };
  const submitDraft = async () => { const j = await post('draft', draft); if (j) setV(j); };
  const [toast, setToast] = useState('');
  const [asking, setAsking] = useState(false);
  const [askMood, setAskMood] = useState(null);
  const hold = useHold(() => ['ready', 'live'].includes(v.status) && setAsking(true));
  const toastTimer = useRef();
  const edit = async (change) => {
    try {
      const r = await fetch(`/api/p/${token}/edit`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(change) });
      const j = await r.json();
      if (j.view) setV({ ...j.view, edits: (v.edits ?? 0) + (j.ok ? 1 : 0) });
      if (j.ok) {
        setToast(`${j.message}${v.status === 'live' && !v.kept ? ` ${them} sees it straight away.` : ''}`);
        clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(''), 4000);
      }
      return j;
    } catch { return { ok: false, errors: ['Could not reach the server. Check your connection and try again.'] }; }
  };

  const dismissWeather = async (date, kind) => {
    const r = await fetch(`/api/p/${token}/weather`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ date, kind }) });
    const j = await r.json(); if (j.view) setV(j.view);
  };
  const weatherWarnings = Object.entries(v.weather ?? {}).filter(([, w]) => w.issue && !w.dismissed && !w.locked);
  const coupleUrl = v.coupleToken ? `${origin}/s/${v.coupleToken}` : '';
  const passed = v.dates.filter((d) => d.ok);
  const rate = v.dates.filter((d) => d.over);
  const n = words(v.profile);
  const days = (list) => list.map(fmtShort).join(list.length > 2 ? '; ' : ' and ');
  const settled = fixing ? [] : v.dates.filter((d) => worked?.includes(d.date) && d.fix);
  const mended = settled.filter((d) => d.fix.outcome === 'fixed').map((d) => d.date);
  const stuck = settled.filter((d) => d.fix.outcome === 'failed' && !d.ok).map((d) => d.date);
  const onPhone = ['kids', 'little'].includes(v.profile.family?.youngest); // under 13s play on the adult's phone: one link
  const other = onPhone ? 'the family' : v.names.partner || (v.profile.vibe === 'friends' ? 'your friend' : 'your partner');
  const crew = v.profile.family ? 'the family' : 'the group';
  const them = (v.group ? crew : other).replace(/^(the|your) /, (m) => m[0].toUpperCase() + m.slice(1));
  const busy = BUSY.includes(v.status) && !v.stalled;
  // Nothing fits these answers, so trying the same ones again won't help: changing them is the next step.
  const noFit = /^No date could be filled/.test(v.error ?? '');

  return (
    <main id="main" className="wrap wide">
      <RememberMe kind="planner" token={token} title={v.title || theme.name} label={v.names?.partner ? `with ${v.names.partner}` : ''} />
      <Confetti burst={burst} theme={theme.id} palette={theme.palette} />
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 20 }}>
        <Brand theme={theme.id} palette={theme.palette} />
        <span className="muted small">🔒 Private page{v.surprised || v.kept ? '' : ': it shows the answers'}</span>
      </div>

      <div className="row" style={{ alignItems: 'flex-end', flexWrap: 'nowrap', marginBottom: 20 }}>
        <div {...hold} title="Hold me to ask for a change" style={{ touchAction: 'manipulation', userSelect: 'none', WebkitUserSelect: 'none' }}><Mascot theme={theme.id} palette={theme.palette} interactive mood={askMood ?? (busy ? 'cheer' : v.status === 'failed' || v.stalled ? 'oops' : v.status === 'ready' ? 'wow' : 'idle')} /></div>
        <div className="speech">
          {busy && (v.kept ? 'I’m on it. This stays between us.' : 'I’m on it. No peeking at the clues!')}
          {v.status === 'ready' && fixing && 'Something didn’t pass my checks, so I’m fixing it.'}
          {v.status === 'ready' && !fixing && !passed.length && 'I’m stuck on this one. Have a look below.'}
          {v.status === 'ready' && !fixing && passed.length > 0 && (passed.length < v.dates.length ? 'Nearly there. Something below needs you.' : v.surprised ? 'All set. I checked everything, and I am not telling you a thing.' : `I planned ${passed.length} ${passed.length === 1 ? n.one : n.many}. ${v.kept ? 'Just between us.' : 'Have a look before you share it.'}`)}
          {v.status === 'live' && (v.allOver ? 'That’s a wrap. How was it?' : v.kept ? 'It’s your idea now. Hold me if you want something changed.' : 'It’s live! Now act natural. Hold me if you want something changed.')}
          {v.status === 'failed' && (noFit ? 'I couldn’t make that fit. Let’s change something.' : 'That did not work. Let’s try again.')}
          {v.stalled && v.restarted && 'I think I dropped my pencil. Shall I start again?'}
          {v.status === 'awaiting-draft' && 'I found the places. The clue writer is not connected on this server yet.'}
        </div>
      </div>

      <p className="eyebrow accent">{theme.name} · {v.profile.label}</p>
      <h1>{v.title ?? `Your ${n.many}`}</h1>
      <p className="muted">
        <span className={`pill ${v.status === 'live' ? 'ok' : v.status === 'failed' || v.stalled ? 'bad' : ''}`}>{v.stalled ? 'Stopped' : v.kept && v.status === 'live' ? 'Yours' : v.kept && v.status === 'drafting' ? 'Writing it up' : STATUS[v.status] ?? v.status}</span>{' '}
        {v.kept ? 'Only you see this plan.' : v.profile.mode === 'A' ? `You plan, ${v.group ? crew : other} is surprised.` : (v.group ? 'Everyone is surprised, you too.' : 'You are both surprised.')}
      </p>

      {v.learned && !v.allOver && (
        <p className="note small" style={{ marginBottom: 16 }}>
          <strong>From last time:</strong>{' '}
          {v.learned.hidden ? 'planned around what you’ve rated and where you’ve been. No spoilers.' : [
            v.learned.moreOf.length > 0 && `more like ${list(v.learned.moreOf)}`,
            v.learned.lessOf.length > 0 && `less like ${list(v.learned.lessOf)}`,
            v.learned.been && 'new places first',
          ].filter(Boolean).join('; ') + '.'}
        </p>
      )}

      {busy && v.restarted && <p className="note small" role="status" style={{ marginBottom: 16 }}>The last try stopped partway, so I started again.</p>}
      {busy && (
        <PlanningProgress status={v.status} startedAt={v.startedAt} area={v.profile.label?.split(',')[0]} kept={v.kept} />
      )}

      {v.stalled && v.restarted && (
        <div className="card stack">
          <p style={{ margin: 0 }}><strong>This stopped before it finished.</strong> Your answers are safe. Starting again takes about 2 minutes.</p>
          <button className="btn" style={{ alignSelf: 'flex-start' }} onClick={regenerate}>Try again</button>
        </div>
      )}

      {v.status === 'failed' && (
        <div className="card stack">
          <div className="error">{v.error}</div>
          <div className="row">
            <a className={`btn ${noFit ? '' : 'ghost'}`} href={canChange ? '/start?again=1' : nextDateHref(v.profile.label, !!v.profile.family)}>{canChange ? 'Change my answers' : 'Start with new answers'}</a>
            <button className={`btn ${noFit ? 'ghost' : ''}`} onClick={regenerate}>Try again</button>
          </div>
        </div>
      )}

      {v.status === 'awaiting-draft' && devDraft && (
        <div className="card stack">
          <h2>Paste a draft (development)</h2>
          <p className="muted small">No AI key is set on this server. Send the request below to the model and paste its JSON reply here. In production this happens automatically.</p>
          <details><summary className="small">Show the request ({Math.round((v.request?.user?.length ?? 0) / 1000)}k characters)</summary><textarea readOnly rows={8} value={JSON.stringify(v.request)} /></details>
          <textarea rows={8} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder='{"title": "...", "dates": [...]}' />
          <button className="btn" onClick={submitDraft} disabled={!draft.trim()}>Check and use this draft</button>
        </div>
      )}

      {err && v.status !== 'ready' && <div className="error" role="alert" style={{ margin: '12px 0' }}>{err}</div>}

      <div className="save-place"><EmailLink api={`/api/p/${token}/email`} compact title="🔖 Save my place" blurb="Email + a code to get back here on any device. Keep the code secret." /></div>
      {['ready', 'live'].includes(v.status) && (
        <>
          {rate.length > 0 && (
            <div className="card stack" style={{ marginBottom: 20 }}>
              <h2 style={{ margin: 0 }}>How was it?</h2>
              <p className="small muted" style={{ margin: 0 }}>Mallow leans that way next time you plan for the same people.</p>
              {rate.map((d) => (
                <div key={d.date} className="verdict">
                  <p className="small" style={{ margin: 0 }}><strong>{fmtShort(d.date)}</strong> · {d.template}</p>
                  <VerdictChips label={d.template} value={d.verdict} onPick={(verdict) => setVerdict(d.date, verdict)} />
                </div>
              ))}
              {err && <div className="error small" role="alert">{err}</div>}
            </div>
          )}
          {v.allOver && <>
            <div className="card stack" style={{ marginBottom: 20 }}>
              <h2 style={{ margin: 0 }}>Ready for another?</h2>
              <a className="btn" style={{ alignSelf: 'flex-start' }} href={nextDateHref(v.profile.label, !!v.profile.family, { kind: 'planner', token })}>Plan our next {n.one} <span className="arrow" aria-hidden="true">→</span></a>
              <TryThemes themes={v.themesToTry} town={v.profile.label} family={!!v.profile.family} from={{ kind: 'planner', token }} />
            </div>
            <div style={{ marginBottom: 20 }}><Feedback url={`/api/p/${token}/feedback`} /></div>
          </>}
          <Fold on={v.allOver} title={v.kept ? 'Your calendar and reminders' : 'Their link and calendars'}>
          {v.status === 'live' && v.kept ? (
            <div ref={shareRef} tabIndex={-1} className="card stack share-card" style={{ marginBottom: 20 }}>
              <h2>This one’s your idea</h2>
              <p style={{ margin: 0 }}>{them} gets no link, no clues and no messages. Book what needs booking, then tell them when to be ready.</p>
              <p className="small muted" style={{ margin: 0 }}>The calendar entries say “Our {n.one}” and list your stops, so skip this if they can see your calendar.</p>
              <AddToCalendar items={[{ token, label: 'My calendar' }]} dates={passed.map((d) => d.date)} />
              <Nudges token={token} pushKey={pushKey} who="planner" left={v.remindersLeft} />
              <p className="small" style={{ margin: 0 }}>Rather they had clues to solve? <button type="button" className="linkish" onClick={() => setKeep(false)}>{onPhone ? 'Turn the clues on' : 'Get a link to send them'}</button></p>
            </div>
          ) : v.status === 'live' ? (
            <div ref={shareRef} tabIndex={-1} className="card stack share-card" style={{ marginBottom: 20 }}>
              {v.guestLinks?.length ? <>
                <h2>Send each person their own link</h2>
                <p className="small muted" style={{ margin: 0 }}>Everyone sees the same clues. Whoever cracks one first opens it for everyone, and gets the credit.</p>
                <div className="stack" style={{ gap: 8 }}>{v.guestLinks.map((g) => <GuestLink key={g.path} name={g.name} url={`${origin}${g.path}`} next={v.guestLinks.find((x) => !sentTo.includes(x.path))?.path === g.path} onCopied={() => setSentTo((s) => [...s, g.path])} />)}</div>
                <p className="small muted" style={{ margin: 0 }}>Your own puzzle link: <a href={coupleUrl}>open it</a> (it doesn’t show answers).</p>
              </> : <>
              <h2>{onPhone ? 'Open this on your phone' : <>Send this to {v.surprised && !v.names.partner ? 'both of you' : other}</>}</h2>
              {onPhone && <p className="small muted" style={{ margin: 0 }}>The kids solve the clues there with you. It doesn’t show answers. <a href={coupleUrl}>Open it here</a></p>}
              <div className="row" style={{ flexWrap: 'nowrap' }}>
                <input ref={linkRef} readOnly value={coupleUrl} aria-label="Link for the couple" onFocus={(e) => e.target.select()} />
                <button className="btn small" onClick={() => copy(coupleUrl, linkRef.current)}>{copied ? 'Copied' : 'Copy'}</button>
              </div>
              {(copied || copyFailed) && <p className="small" role="status">{copied ? onPhone ? 'Copied. Paste it into your phone’s browser.' : 'Copied. Paste it into a message to them.' : 'Your browser blocked copying. Press and hold the link to copy it.'}</p>}
              </>}
              <p className="small muted" style={{ margin: 0 }}>Add to calendars. {onPhone ? 'The family one' : 'Theirs'} just says “somewhere secret”.</p>
              <AddToCalendar dates={passed.map((d) => d.date)} items={[{ token: v.coupleToken, label: v.surprised ? 'Our calendar' : onPhone ? 'Family calendar' : 'Their calendar' },
                ...(v.surprised ? [] : [{ token, label: 'My calendar' }])]} />
              <Nudges token={token} pushKey={pushKey} who="planner" left={v.remindersLeft} />
              {v.canKeep && <p className="small" style={{ margin: 0 }}>{onPhone ? 'Rather skip the clues?' : 'Not sent it?'} <button type="button" className="linkish" onClick={() => setConfirming('keep')}>Keep it to myself instead</button></p>}
            </div>
          ) : (<>

            <div className="card row" style={{ justifyContent: 'space-between', marginBottom: 20 }}>
              <div style={{ flex: '1 1 320px' }}><ChecksPanel dates={v.dates} surprised={v.surprised} kept={v.kept} n={n} /><span className="muted small">Only {n.many} that pass{v.dates.some((d) => d.override?.accepted.length) ? ', or that you chose anyway,' : ''} {v.kept ? 'make your plan' : 'go to '}{v.kept ? '' : v.group ? crew : v.surprised ? 'you both' : other}. {v.dates.length - passed.length > 0 && 'The rest are left out.'}</span></div>
              <div className="row">
                <button className="linkish small" onClick={() => setConfirming('start-over')}>Start over</button>
              </div>
            </div>
            {(v.kept || v.canKeep) && (
              <details className="card" style={{ marginBottom: 20 }}>
                <summary><strong>{v.kept ? 'Only you see this plan.' : onPhone ? 'The kids solve clues on your phone.' : 'They get a link with clues to solve.'}</strong> <span className="small muted">Change</span></summary>
                <div className="grid2" role="group" aria-label="Who sees the plan?" style={{ marginTop: 12 }}>
                  <button type="button" className="choice" aria-pressed={!v.kept} onClick={() => v.kept && setKeep(false)}><strong>{onPhone ? 'Solve clues on my phone' : 'Send them a link'}</strong><span className="muted small">{onPhone ? 'You get one link, for your phone.' : 'They get clues to solve. You send the link yourself.'}</span></button>
                  <button type="button" className="choice" aria-pressed={v.kept} onClick={() => !v.kept && setKeep(true)}><strong>Keep it to myself</strong><span className="muted small">No link, no clues, so you can make it your own idea.</span></button>
                </div>
              </details>
            )}
          </>)}
          </Fold>

          <div className="row" style={{ justifyContent: 'space-between', margin: '8px 0 10px' }}>
            <h2 id="dates" style={{ margin: 0, scrollMarginTop: 16 }}>{n.Many}</h2>
            <span className="small muted">Tap to edit</span>
          </div>
          {fixing ? (
            <p className="weather-banner" role="status"><strong>Fixing {days(v.fixing)}.</strong> {v.fixing.length > 1 ? 'They' : 'It'} didn’t pass a check, so I’m planning {v.fixing.length > 1 ? 'them' : 'it'} again. About a minute{v.fixing.length > 1 ? ' each' : ''}. You can leave this page.</p>
          ) : mended.length + stuck.length > 0 && (
            <p className={`weather-banner ${stuck.length ? '' : 'good'}`} role="status">
              {mended.length > 0 && <><strong>Fixed {days(mended)}.</strong> {mended.length > 1 ? 'They pass' : 'It passes'} every check now. </>}
              {stuck.length > 0 && <><strong>I couldn’t fix {days(stuck)}.</strong> {stuck.length > 1 ? 'They need' : 'It needs'} you: <button type="button" className="linkish" onClick={() => setShow({ date: stuck[0], at: Date.now() })}>see your options</button></>}
            </p>
          )}
          {weatherWarnings.length > 0 && (
            <p className="weather-banner" role="status">
              <strong>Weather check:</strong> {weatherWarnings.map(([date, w]) => <span key={date}>{w.issue.text.toLowerCase()} on {fmtShort(date)}. <button type="button" className="linkish" onClick={() => setShow({ date, at: Date.now() })}>See options for {fmtShort(date)}</button> </span>)}
            </p>
          )}
          <div className="pdates">
            {v.dates.map((d) => (
              <PlannerDate key={`${d.date}${d.fix?.outcome ?? ''}`} d={d} fixing={!!v.fixing?.includes(d.date)} paused={fixing} live={v.status === 'live'} tz={v.profile?.timezone} budget={v.surprised ? null : v.profile?.budget} w={v.weather?.[d.date]} onDismissWeather={dismissWeather} n={n} surprised={v.surprised} kept={v.kept} canRewrite={v.canRewrite} onEdit={edit} defaultOpen={!d.ok && !v.fixing?.includes(d.date) && !v.needsFix} show={show?.date === d.date ? show.at : 0} />
            ))}
          </div>
          {v.removed?.length > 0 && (
            <div className="removed small">
              <span className="muted">Removed:</span>
              {v.removed.map((r) => (
                <span key={r.date} className="row" style={{ gap: 6 }}>{new Date(`${r.date}T12:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                  <button type="button" className="linkish" onClick={() => edit({ kind: 'restore', date: r.date })}>Put back</button></span>
              ))}
            </div>
          )}
          <div style={{ marginTop: 24 }} />
          {v.opener && !v.kept && <div className="card" style={{ margin: '0 0 16px' }}><p className="eyebrow">The opening clue</p><p className="serif rich" style={{ fontSize: '1.15rem' }}>{v.opener.teaser}</p><p className="small muted" style={{ margin: 0 }}>Answer: <strong className="mono">{v.opener.keyword}</strong></p></div>}
          {v.toast && <section className="card stack" style={{ marginBottom: 16 }}>
            <h2 style={{ margin: 0 }}>How {v.group ? `${crew} is` : v.surprised ? 'you’re both' : 'they’re'} doing</h2>
            <ToastMeter points={v.toast.points} max={v.toast.max} breakdown={v.toast.breakdown} n={n} />
          </section>}
          {!v.group && !v.kept && !onPhone && <GiftCard v={v} token={token} onView={setV} />}
          <AboutUs v={v} token={token} onView={setV} />
          <PlanCard v={v} token={token} onView={setV} n={n} />
          {v.status === 'live' && !v.allOver && (v.kept ? v.anyOver : v.usage?.opened > 0) && <div style={{ marginTop: 20 }}><Feedback url={`/api/p/${token}/feedback`} /></div>}
          <p style={{ margin: '24px 0 0' }}><button type="button" className="linkish small danger-link" onClick={() => setConfirming('delete')}>Delete these {n.many}</button></p>
          <ConfirmDialog open={confirming === 'delete'} danger title={`Delete these ${n.many}?`} action="Delete for good" onClose={() => setConfirming('')} onConfirm={removeAll}>
            {v.kept ? `This removes every ${n.one} and its calendar entry.` : <>This removes every {n.one}, clue, photo and calendar entry for {v.group || onPhone ? 'everyone' : 'both of you'}.</>} It can’t be undone.
          </ConfirmDialog>
          <ConfirmDialog open={confirming === 'keep'} title="Keep it to yourself?" action="Turn off the link" onClose={() => setConfirming('')} onConfirm={async () => { await setKeep(true); setConfirming(''); }}>
            The link stops working and nothing is sent to them. If you’ve already sent it, they’ll see “not found”.
          </ConfirmDialog>
          <ConfirmDialog open={confirming === 'start-over'} danger title="Start this plan over?" action="Replace my plan" onClose={() => setConfirming('')} onConfirm={async () => { setConfirming(''); await regenerate(); }}>
            All {v.dates.length} {v.dates.length === 1 ? n.one : n.many} and every change you made are replaced with new ones. You can’t get this plan back. To change just one, open it and choose “Re-plan this {n.one}”.
          </ConfirmDialog>
          {toast && <div className="toast" role="status">{toast}</div>}
          {v.status === 'ready' && (
            <div className="approve-bar" role="region" aria-label="Approve your plan">
              {err && <div className="error small" role="alert">{err}</div>}
              <span className="small"><strong>{passed.length} of {v.dates.length}</strong> ready</span>
              {!v.kept && <a className="btn ghost small" href={`/p/${token}/preview`}>Preview</a>}
              <button className="btn" onClick={approve} disabled={!passed.length || fixing}>{v.kept ? 'Use this plan' : v.group ? 'Approve and get the links' : 'Approve and get the link'}</button>
            </div>
          )}
          {['ready', 'live'].includes(v.status) && <AskMallow dates={v.dates} token={token} open={asking} onOpen={() => setAsking(true)} onClose={() => { setAsking(false); setAskMood(null); }} onView={(nv) => setV({ ...nv, edits: (v.edits ?? 0) + 1 })} onMood={(m) => { setAskMood(m); if (m === 'cheer') setBurst((b) => b + 1); }} />}
        </>
      )}
    </main>
  );
}
