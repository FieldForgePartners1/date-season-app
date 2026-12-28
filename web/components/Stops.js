'use client';
// The date itself, one stop at a time: where to go, then the one thing to do there, then the next stop when they ask.
// Rules and timing: lib/steps.js. The whole plan shows once the date is over, or if they ask for it.
import { useEffect, useRef, useState } from 'react';
import { t12, when } from '../lib/scheduleText';
import { EARLY_MIN } from '../lib/stepTimes';

const Directions = ({ s, className = 'btn ghost' }) => s.mapsUrl && <a className={className} href={s.mapsUrl} target="_blank" rel="noreferrer">Directions</a>;
const timeOf = (iso, tz) => when(iso, tz).split(' · ')[1];
const cap = (n) => (n === 1 ? '1 minute' : `${n} minutes`);

export function WholePlan({ stops }) {
  return (
    <div className="stack">{stops.map((s, i) => (
      <div className="stop" key={i}>
        <strong>{t12(s.arrive)} · {s.name}</strong>{s.skipped && <span className="small muted"> · skipped</span>}
        <div className="small muted">{s.address}{s.mapsUrl && <> · <Directions s={s} className="" /></>}</div>
        <div className="stop-do">{s.whatToDo}{s.optionalSpend && <span className="small muted"> Buying something here is up to you.</span>}</div>
      </div>
    ))}</div>
  );
}

export default function Stops({ d, now, tz, onStep }) {
  const p = d.step;
  const [sure, setSure] = useState(null); // 'next', 'skip' or 'all': the taps that can't be taken back
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const head = useRef(null), task = useRef(null);
  const seen = useRef(`${p?.i}:${p?.here}`);
  // After a tap, take them to what just opened.
  useEffect(() => {
    const k = `${p?.i}:${p?.here}`;
    if (!p || k === seen.current) return;
    seen.current = k; setSure(null); setErr('');
    const el = p.here ? task.current : head.current;
    el?.focus({ preventScroll: true }); el?.scrollIntoView({ block: 'center' });
  }, [p]);
  if (!p) return <WholePlan stops={d.stops} />;
  const s = d.stops[p.i];
  const act = async (a) => { setBusy(true); setErr(''); const r = await onStep(a, p.i); setBusy(false); setSure(null); if (r?.error) setErr(r.error); };
  const next = () => (new Date(p.leaveAt) - now > EARLY_MIN * 6e4 ? setSure('next') : act('next'));
  const waiting = p.hereFrom && new Date(p.hereFrom) > now;
  const ask = (a, yes, text) => (
    <div className="stack" style={{ gap: 10 }} role="group" aria-label="Are you sure?">
      <p style={{ margin: 0 }}>{text}</p>
      <div className="row" style={{ gap: 14 }}><button type="button" className="btn" disabled={busy} onClick={() => act(a)}>{yes}</button><button type="button" className="linkish" onClick={() => setSure(null)}>Not yet</button></div>
    </div>
  );
  return (
    <div className="stack one-stop">
      {d.stops.slice(0, p.i).map((x, i) => (
        <div className="stop was small" key={i}><span className="muted">{x.skipped ? 'Skipped' : 'Been'}:</span> {x.name}</div>
      ))}
      <div className="stop is">
        <p className="eyebrow" style={{ margin: 0 }}>{p.total > 1 ? `Stop ${p.i + 1} of ${p.total} · ` : ''}{t12(s.arrive)}</p>
        <h2 ref={head} tabIndex={-1}>{s.name}</h2>
        {!p.home && <p className="small muted" style={{ margin: 0 }}>{s.address}{p.here && s.mapsUrl && <> · <Directions s={s} className="" /></>}</p>}

        {!p.here && <>
          <p style={{ margin: '12px 0' }}>{waiting ? <>Be there at {t12(s.arrive)}. There’s one thing to do when you arrive: “We’re here” opens it, from {timeOf(p.hereFrom, tz)}.</> : 'There’s one thing to do when you arrive. Tap when you get there.'}</p>
          <div className="row" style={{ gap: 10 }}>
            {!waiting && <button type="button" className="btn" disabled={busy} onClick={() => act('here')}>{busy ? 'Opening…' : 'We’re here'}</button>}
            <Directions s={s} />
          </div>
          {p.i === 0 && p.total > 1 && <p className="small muted" style={{ margin: '12px 0 0' }}>{p.total} stops, done by about {t12(p.endsAt)}{p.longestHop ? `, never more than ${cap(p.longestHop)} apart` : ''}. The next one opens when you ask for it.</p>}
        </>}

        {p.here && <>
          <div className="do" ref={task} tabIndex={-1}>
            <p className="eyebrow" style={{ margin: 0 }}>Your one thing to do</p>
            <p className="do-text">{s.whatToDo}</p>
            {s.optionalSpend && <p className="small muted" style={{ margin: '8px 0 0' }}>Buying something here is up to you.</p>}
          </div>
          {p.last ? <p style={{ margin: 0 }}>{p.total > 1 ? 'This is the last stop. ' : ''}Stay as long as you like.</p>
            : sure === 'next' ? ask('next', 'Open the next stop', `You have until about ${timeOf(p.leaveAt, tz)} here. Open the next stop already?`)
              : <div className="row" style={{ gap: 14 }}>
                  <button type="button" className="btn" disabled={busy} onClick={next}>{busy ? 'Opening…' : <>What’s next? <span className="arrow" aria-hidden="true">→</span></>}</button>
                  <span className="small muted">Plan to leave around {timeOf(p.leaveAt, tz)}.</span>
                </div>}
        </>}
        {err && <p className="error small" role="alert" style={{ margin: '10px 0 0' }}>{err}</p>}

        <details className="small plan-b">
          <summary>Closed, or a change of plan?</summary>
          {sure === 'skip' ? ask('skip', 'Skip it', p.last ? 'Skip this one? It’s the last stop, so that ends the plan.' : 'Skip this one and open the next stop?')
            : sure === 'all' ? ask('all', 'Show it all', 'Show every stop now? The surprises go with it.')
              : <div className="stack" style={{ gap: 12 }}>
                  {p.nearby && <a href={p.nearby.url} target="_blank" rel="noreferrer">Find another {p.nearby.kind} nearby</a>}
                  <button type="button" className="linkish" onClick={() => setSure('skip')}>Skip this stop</button>
                  {!p.last && <button type="button" className="linkish" onClick={() => setSure('all')}>Show us the whole plan</button>}
                </div>}
        </details>
      </div>
      {Array.from({ length: p.total - p.i - 1 }, (_, i) => <div className="stop sealed small muted" key={`s${i}`}>Stop {p.i + 2 + i}: still sealed</div>)}
    </div>
  );
}
