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
import Nudges from '../../../components/Nudges';
import EmailLink from '../../../components/EmailLink';
import PlanningProgress from '../../../components/PlanningProgress';
import { RememberMe, forget } from '../../../components/Remember';

const BUSY = ['new', 'shortlisting', 'drafting'];
const STATUS = {
  new: 'Starting', shortlisting: 'Scouting', drafting: 'Writing clues',
  'awaiting-draft': 'Waiting for clues (development mode)', ready: 'Ready for your review', live: 'Shared',
  failed: 'Something went wrong',
};
const fmtDate = (d) => new Date(`${d}T12:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const t12 = (hhmm) => { if (!hhmm) return ''; const [h, m] = hhmm.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };

// One guest's personal link, with its own Copy button.
function GuestLink({ name, url }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="row guest-link" style={{ flexWrap: 'nowrap', alignItems: 'center' }}>
      <strong style={{ minWidth: 84 }}>{name}</strong>
      <input readOnly value={url} aria-label={`Link for ${name}`} onFocus={(e) => e.target.select()} />
      <button className="btn small" onClick={async () => { try { await navigator.clipboard.writeText(url); setCopied(true); } catch {} }}>{copied ? 'Copied' : 'Copy'}</button>
    </div>
  );
}

export default function PlannerClient({ token, initial, theme, devDraft, pushKey, mailOn }) {
  const [v, setV] = useState(initial);
  const [err, setErr] = useState('');
  const [draft, setDraft] = useState('');
  const [burst, setBurst] = useState(0);
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState('');
  useEffect(() => setOrigin(window.location.origin), []);

  // Poll while the season is being built.
  useEffect(() => {
    if (!BUSY.includes(v.status)) return;
    const t = setInterval(async () => {
      const r = await fetch(`/api/p/${token}`, { cache: 'no-store' });
      if (r.ok) setV(await r.json());
    }, 2500);
    return () => clearInterval(t);
  }, [v.status, token]);

  const post = async (path, bodyText) => {
    setErr('');
    const r = await fetch(`/api/p/${token}/${path}`, { method: 'POST', body: bodyText });
    const j = await r.json();
    if (!r.ok) { setErr(j.error ?? 'Something went wrong'); return null; }
    return j;
  };
  const regenerate = async () => { const j = await post('generate'); if (j) setV({ ...v, status: j.status, error: null }); };
  const approve = async () => { const j = await post('approve'); if (j) { setV(j); setBurst((b) => b + 1); } };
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
        setToast(`${j.message}${v.status === 'live' ? ` ${them} ${v.group ? 'see' : 'sees'} it straight away.` : ''}`);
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
  const n = words(v.profile);
  const them = v.group ? 'The group' : 'Your partner';
  const busy = BUSY.includes(v.status);

  return (
    <main id="main" className="wrap wide">
      <RememberMe kind="planner" token={token} title={v.title || theme.name} label={v.names?.partner ? `with ${v.names.partner}` : ''} />
      <Confetti burst={burst} theme={theme.id} palette={theme.palette} />
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 20 }}>
        <Brand theme={theme.id} palette={theme.palette} />
        <span className="muted small">🔒 Private page{v.surprised ? '' : ': it shows the answers'}</span>
      </div>

      <div className="row" style={{ alignItems: 'flex-end', flexWrap: 'nowrap', marginBottom: 20 }}>
        <div {...hold} title="Hold me to ask for a change" style={{ touchAction: 'manipulation', userSelect: 'none', WebkitUserSelect: 'none' }}><Mascot theme={theme.id} palette={theme.palette} interactive mood={askMood ?? (busy ? 'cheer' : v.status === 'failed' ? 'oops' : ['new', 'shortlisting', 'drafting'].includes(v.status) ? 'think' : v.status === 'ready' ? 'wow' : 'idle')} /></div>
        <div className="speech">
          {busy && 'I’m on it. No peeking at the clues!'}
          {v.status === 'ready' && (v.surprised ? 'All set. I checked everything, and I am not telling you a thing.' : `I planned ${passed.length} ${passed.length === 1 ? n.one : n.many}. Have a look before I share.`)}
          {v.status === 'live' && 'Shared! Now act natural. Hold me if you want something changed.'}
          {v.status === 'failed' && 'That did not work. Let me try again.'}
          {v.status === 'awaiting-draft' && 'I found the places. The clue writer is not connected on this server yet.'}
        </div>
      </div>

      <p className="eyebrow accent">{theme.name} · {v.profile.label}</p>
      <h1>{v.title ?? `Your ${n.many}`}</h1>
      <p className="muted">
        <span className={`pill ${v.status === 'live' ? 'ok' : v.status === 'failed' ? 'bad' : ''}`}>{STATUS[v.status] ?? v.status}</span>{' '}
        {v.profile.mode === 'A' ? (v.group ? 'You plan, the group is surprised.' : 'You plan, your partner is surprised.') : (v.group ? 'Everyone is surprised, you too.' : 'You are both surprised.')}
      </p>

      {busy && (
        <PlanningProgress status={v.status} startedAt={v.startedAt} area={v.profile.label?.split(',')[0]} />
      )}

      {v.status === 'failed' && (
        <div className="card stack">
          <div className="error">{v.error}</div>
          <button className="btn" onClick={regenerate}>Try again</button>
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

      {err && <div className="error" role="alert" style={{ margin: '12px 0' }}>{err}</div>}

      <div className="save-place"><EmailLink api={`/api/p/${token}/email`} compact title="🔖 Save my place" blurb="Email + a code to get back here on any device. Keep the code secret." /></div>
      {['ready', 'live'].includes(v.status) && (
        <>
          {v.status === 'live' ? (
            <div className="card stack" style={{ marginBottom: 20 }}>
              {v.guestLinks?.length ? <>
                <h2>Send each person their own link</h2>
                <p className="small muted" style={{ margin: 0 }}>Everyone sees the same clues. Whoever cracks one first opens it for the whole group, and gets the credit.</p>
                <div className="stack" style={{ gap: 8 }}>{v.guestLinks.map((g) => <GuestLink key={g.path} name={g.name} url={`${origin}${g.path}`} />)}</div>
                <p className="small muted" style={{ margin: 0 }}>Your own puzzle link: <a href={coupleUrl}>open it</a> (it doesn’t show answers).</p>
              </> : <>
              <h2>Send this to {v.names.partner || (v.surprised ? 'both of you' : 'your partner')}</h2>
              <div className="row" style={{ flexWrap: 'nowrap' }}>
                <input readOnly value={coupleUrl} aria-label="Link for the couple" onFocus={(e) => e.target.select()} />
                <button className="btn small" onClick={() => { navigator.clipboard.writeText(coupleUrl); setCopied(true); }}>{copied ? 'Copied' : 'Copy'}</button>
              </div>
              </>}
              <p className="small muted" style={{ margin: 0 }}>Add to calendars. Theirs just says “somewhere secret”.</p>
              <div className="row">
                <a suppressHydrationWarning className="btn ghost small" href={webcal(v.coupleToken)}>📅 {v.surprised ? 'Our calendar' : 'Their calendar'}</a>
                {!v.surprised && <a suppressHydrationWarning className="btn ghost small" href={webcal(token)}>📅 My calendar</a>}
              </div>
              <Nudges token={token} pushKey={pushKey} who="planner" />
            </div>
          ) : (
            <div className="card row" style={{ justifyContent: 'space-between', marginBottom: 20 }}>
              <div style={{ flex: '1 1 320px' }}><ChecksPanel dates={v.dates} surprised={v.surprised} n={n} /><span className="muted small">Only {n.many} that pass go to {v.group ? 'the group' : v.surprised ? 'you both' : 'your partner'}. {v.dates.length - passed.length > 0 && 'The rest are left out.'}</span></div>
              <div className="row">
                <a className="btn ghost small" href={`/p/${token}/preview`}>Preview their view</a>
                <button className="btn ghost small" onClick={regenerate}>Start over</button>
              </div>
            </div>
          )}


          <div className="row" style={{ justifyContent: 'space-between', margin: '8px 0 10px' }}>
            <h2 id="dates" style={{ margin: 0, scrollMarginTop: 16 }}>{n.Many}</h2>
            <span className="small muted">Tap to edit</span>
          </div>
          {weatherWarnings.length > 0 && (
            <p className="weather-banner" role="status">
              <strong>Weather check:</strong> {weatherWarnings.map(([date, w]) => `${w.issue.text.toLowerCase()} on ${new Date(`${date}T12:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}`).join('; ')}. Open the date to fix it.
            </p>
          )}
          <div className="pdates">
            {v.dates.map((d) => (
              <PlannerDate key={d.date} d={d} tz={v.profile?.timezone} budget={v.surprised ? null : v.profile?.budget} w={v.weather?.[d.date]} onDismissWeather={dismissWeather} n={n} surprised={v.surprised} canRewrite={v.canRewrite} onEdit={edit} defaultOpen={!d.ok} />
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
          {v.opener && <div className="card" style={{ margin: '0 0 16px' }}><p className="eyebrow">The opening clue</p><p className="serif rich" style={{ fontSize: '1.15rem' }}>{v.opener.teaser}</p><p className="small muted" style={{ margin: 0 }}>Answer: <strong className="mono">{v.opener.keyword}</strong></p></div>}
          {v.toast && <section className="card stack" style={{ marginBottom: 16 }}>
            <h2 style={{ margin: 0 }}>How {v.group ? 'the group is' : v.surprised ? 'you’re both' : 'they’re'} doing</h2>
            <ToastMeter points={v.toast.points} max={v.toast.max} breakdown={v.toast.breakdown} n={n} />
          </section>}
          {['ready', 'live'].includes(v.status) && !v.group && <GiftCard v={v} token={token} onView={setV} />}
          {['ready', 'live'].includes(v.status) && <AboutUs v={v} token={token} onView={setV} />}
          {['ready', 'live'].includes(v.status) && <PlanCard v={v} token={token} onView={setV} n={n} />}
          {v.status === 'live' && v.usage?.opened > 0 && <div style={{ marginTop: 20 }}><Feedback url={`/api/p/${token}/feedback`} /></div>}
          <details className="danger small" style={{ marginTop: 24 }}>
            <summary>Delete these {n.many}</summary>
            <p className="muted" style={{ margin: '8px 0' }}>This removes every {n.one}, clue, photo and calendar entry for {v.group ? 'everyone' : 'both of you'}. It can’t be undone.</p>
            <button type="button" className="btn ghost small" style={{ color: '#b42318', borderColor: '#b42318' }} onClick={async () => {
              if (!window.confirm(`Delete all of these ${n.many} for ${v.group ? 'everyone' : 'both of you'}? This can’t be undone.`)) return;
              const r = await fetch(`/api/p/${token}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: 'delete' }) });
              if ((await r.json()).ok) { forget(token); forget(v.coupleToken); window.location.href = '/?deleted=1'; } else setToast('Could not delete. Try again.');
            }}>Delete for good</button>
          </details>
          {toast && <div className="toast" role="status">{toast}</div>}
          {v.status === 'ready' && (
            <div className="approve-bar" role="region" aria-label="Approve your plan">
              <span className="small"><strong>{passed.length} of {v.dates.length}</strong> ready</span>
              <a className="btn ghost small" href={`/p/${token}/preview`}>Preview</a>
              <button className="btn" onClick={approve} disabled={!passed.length}>Approve and share</button>
            </div>
          )}
          {['ready', 'live'].includes(v.status) && <AskMallow dates={v.dates} token={token} open={asking} onOpen={() => setAsking(true)} onClose={() => { setAsking(false); setAskMood(null); }} onView={(nv) => setV({ ...nv, edits: (v.edits ?? 0) + 1 })} onMood={(m) => { setAskMood(m); if (m === 'cheer') setBurst((b) => b + 1); }} />}
        </>
      )}
    </main>
  );
}

const webcal = (t) => (typeof window === 'undefined' ? `/cal/${t}.ics` : `webcal://${window.location.host}/cal/${t}.ics`);

function linkify(text) {
  const parts = text.split(/(https?:\/\/\S+)/g);
  return parts.map((p, i) => (/^https?:\/\//.test(p) ? <a key={i} href={p} target="_blank" rel="noreferrer">buy tickets</a> : p));
}
