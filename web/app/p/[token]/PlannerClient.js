'use client';
import { useEffect, useState } from 'react';
import Mascot from '../../../components/Mascot';
import Confetti from '../../../components/Confetti';

const BUSY = ['new', 'shortlisting', 'drafting'];
const STATUS = {
  new: 'Getting started', shortlisting: 'Finding open places and real events near you', drafting: 'Writing your clues',
  'awaiting-draft': 'Waiting for clues (development mode)', ready: 'Ready for your review', live: 'Shared',
  failed: 'Something went wrong',
};
const fmtDate = (d) => new Date(`${d}T12:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const t12 = (hhmm) => { if (!hhmm) return ''; const [h, m] = hhmm.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };

export default function PlannerClient({ token, initial, theme, devDraft }) {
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

  const coupleUrl = v.coupleToken ? `${origin}/s/${v.coupleToken}` : '';
  const passed = v.dates.filter((d) => d.ok);
  const busy = BUSY.includes(v.status);

  return (
    <main className="wrap wide">
      <Confetti burst={burst} theme={theme.id} palette={theme.palette} />
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 20 }}>
        <a href="/" style={{ fontFamily: 'var(--serif)', fontWeight: 700, color: 'var(--ink)', textDecoration: 'none' }}>Date Season</a>
        <span className="muted small">Keep this page's link private. It shows {v.surprised ? 'your season status' : 'every answer'}.</span>
      </div>

      <div className="row" style={{ alignItems: 'flex-end', flexWrap: 'nowrap', marginBottom: 20 }}>
        <Mascot theme={theme.id} palette={theme.palette} interactive mood={busy ? 'cheer' : v.status === 'failed' ? 'oops' : ['new', 'shortlisting', 'drafting'].includes(v.status) ? 'think' : v.status === 'ready' ? 'wow' : 'idle'} />
        <div className="speech">
          {busy && 'Scouting. Checking opening hours, reviews and drive times…'}
          {v.status === 'ready' && (v.surprised ? 'All set. I checked everything, and I am not telling you a thing.' : `I planned ${passed.length} date${passed.length === 1 ? '' : 's'}. Have a look before I share.`)}
          {v.status === 'live' && 'Shared! Now act natural.'}
          {v.status === 'failed' && 'That did not work. Let me try again.'}
          {v.status === 'awaiting-draft' && 'I found the places. The clue writer is not connected on this server yet.'}
        </div>
      </div>

      <p className="eyebrow accent">{theme.name} season · {v.profile.label}</p>
      <h1>{v.title ?? 'Your season'}</h1>
      <p className="muted">
        <span className={`pill ${v.status === 'live' ? 'ok' : v.status === 'failed' ? 'bad' : ''}`}>{STATUS[v.status] ?? v.status}</span>{' '}
        {v.profile.mode === 'A' ? 'You plan, your partner is surprised.' : 'You are both surprised.'}
      </p>

      {busy && (
        <div className="card stack" aria-live="polite">
          <div className="progress"><span style={{ width: v.status === 'drafting' ? '75%' : '35%' }} /></div>
          <ul className="small muted" style={{ margin: 0, paddingLeft: 18 }}>{v.log.slice(-5).map((l, i) => <li key={i}>{l.msg}</li>)}</ul>
        </div>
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

      {['ready', 'live'].includes(v.status) && (
        <>
          {v.status === 'live' ? (
            <div className="card stack" style={{ marginBottom: 20 }}>
              <h2>Send this to {v.names.partner || (v.surprised ? 'both of you' : 'your partner')}</h2>
              <div className="row" style={{ flexWrap: 'nowrap' }}>
                <input readOnly value={coupleUrl} aria-label="Link for the couple" onFocus={(e) => e.target.select()} />
                <button className="btn small" onClick={() => { navigator.clipboard.writeText(coupleUrl); setCopied(true); }}>{copied ? 'Copied' : 'Copy'}</button>
              </div>
              <p className="small muted" style={{ margin: 0 }}>Block the evenings now: add the calendar file to both your calendars. Your partner's version says only "somewhere secret".</p>
              <div className="row">
                <a className="btn ghost small" href={`/cal/${v.coupleToken}.ics`}>Calendar for {v.surprised ? 'both of you' : 'your partner'}</a>
                {!v.surprised && <a className="btn ghost small" href={`/cal/${token}.ics`}>Your calendar (with places and bookings)</a>}
              </div>
            </div>
          ) : (
            <div className="card row" style={{ justifyContent: 'space-between', marginBottom: 20 }}>
              <div><strong>{passed.length} of {v.dates.length} dates passed every check.</strong><br /><span className="muted small">Only those go to {v.surprised ? 'you both' : 'your partner'}. {v.dates.length - passed.length > 0 && 'The rest are left out.'}</span></div>
              <div className="row">
                <a className="btn ghost small" href={`/p/${token}/preview`}>Preview their view</a>
                <button className="btn ghost small" onClick={regenerate}>Start over</button>
                <button className="btn" onClick={approve} disabled={!passed.length}>Approve and share</button>
              </div>
            </div>
          )}

          {v.opener && <div className="card" style={{ marginBottom: 16 }}><p className="eyebrow">The opening clue</p><p className="serif rich" style={{ fontSize: '1.15rem' }}>{v.opener.teaser}</p><p className="small muted" style={{ margin: 0 }}>Answer: <strong className="mono">{v.opener.keyword}</strong></p></div>}

          <div className="stack">
            {v.dates.map((d) => (
              <article className="card stack" key={d.date}>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <div><p className="eyebrow" style={{ margin: 0 }}>{fmtDate(d.date)} · {t12(d.start)} to {t12(d.end)}</p><h3 style={{ margin: '4px 0 0' }}>{d.template}</h3></div>
                  <div className="row">
                    {d.farTrip && <span className="pill">Day trip</span>}
                    {d.needsApproval && <span className="pill warn">Extra day trip: OK it?</span>}
                    <span className={`pill ${d.ok ? 'ok' : 'bad'}`}>{d.ok ? 'Checked' : 'Left out'}</span>
                  </div>
                </div>
                {!v.surprised && d.teaser && <>
                  <p className="serif rich" style={{ fontSize: '1.1rem', margin: 0 }}>{d.teaser}</p>
                  <div className="small">
                    <p className="eyebrow" style={{ margin: '0 0 4px' }}>Clue</p>
                    <p className="rich" style={{ margin: '0 0 8px' }}>{d.clue}</p>
                    <p className="muted rich" style={{ margin: 0 }}>Hint: {d.hint}</p>
                    <p style={{ margin: '4px 0 0' }}>Answer: <strong className="mono">{d.keyword}</strong></p>
                  </div>
                  <div className="stack">{d.stops.map((s, i) => (
                    <div className="stop" key={i}>
                      <strong>{t12(s.arrive)}–{t12(s.leave)} · {s.name}</strong>
                      <div className="small muted">{s.address}{s.mapsUrl && <> · <a href={s.mapsUrl} target="_blank" rel="noreferrer">Map</a></>}</div>
                      <div className="small">{s.whatToDo}</div>
                    </div>
                  ))}</div>
                  {d.bookingTasks.length > 0 && <div><p className="eyebrow" style={{ margin: '6px 0' }}>You need to book</p>
                    <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{d.bookingTasks.map((b) => <li key={b}>{linkify(b)}</li>)}</ul></div>}
                </>}
                {d.errors.length > 0 && <div className="error small">{d.errors.join(' · ')}</div>}
                {d.warnings.length > 0 && <div className="note"><strong>Worth knowing: </strong>{d.warnings.join(' · ')}</div>}
              </article>
            ))}
          </div>
        </>
      )}
    </main>
  );
}

function linkify(text) {
  const parts = text.split(/(https?:\/\/\S+)/g);
  return parts.map((p, i) => (/^https?:\/\//.test(p) ? <a key={i} href={p} target="_blank" rel="noreferrer">buy tickets</a> : p));
}
