'use client';
import { useEffect, useRef, useState } from 'react';
import { count } from '../../components/Visit';
import { PrefsFields, usePrefs, post, HolidayLine } from '../../components/MeetForm';

const nextFriday = () => {
  const d = new Date(); d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7 || 7));
  return d.toLocaleDateString('en-CA');
};

export default function MeetStart() {
  const [v, set] = usePrefs({ date: '', time: '17:00', until: '21:00' });
  const [solo, setSolo] = useState(null); // their call, never ours: it decides whether the other person hears about Mallow
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [unchosen, setUnchosen] = useState(false); // they pressed the button without saying who sees Mallow
  const whoRef = useRef(null);
  const choose = (x) => { setSolo(x); setUnchosen(false); setErr(''); };
  // This page is built once and served for days, so the dates are filled in on the visitor's own clock.
  const [today, setToday] = useState(undefined);
  useEffect(() => { setToday(new Date().toLocaleDateString('en-CA')); set({ date: nextFriday() }); }, []);
  async function go(e) {
    e.preventDefault();
    if (solo === null) {
      // The choice is far above the button, so take them to it and say why there.
      setUnchosen(true); setErr('');
      whoRef.current?.scrollIntoView({ block: 'center' });
      whoRef.current?.querySelector('button')?.focus({ preventScroll: true });
      return;
    }
    setBusy(true); setErr('');
    const j = await post('/api/meet', { ...v, oneArea: true, ...(solo ? { solo: true, until: undefined } : {}) });
    if (j.token) {
      count('spot');
      try { localStorage.setItem('mallow-meet', j.token); } catch {}
      location.href = `/m/${j.token}?new=1`;
      return;
    }
    setBusy(false); setErr(j.error ?? 'That didn’t work. Try again?');
  }
  return (
    <form className="card stack meet-form" onSubmit={go}>
      <div className="field" ref={whoRef}>
        <span className="lbl" id="l-solo">Who sees Mallow?</span>
        <div className="grid2" role="group" aria-labelledby="l-solo">
          <button type="button" className="choice" aria-pressed={solo === true} onClick={() => choose(true)}><strong>Just me</strong><span className="muted small">Get a spot now and suggest it yourself. They never see Mallow.</span></button>
          <button type="button" className="choice" aria-pressed={solo === false} onClick={() => choose(false)}><strong>Both of us</strong><span className="muted small">Send a link. They pick a time and what they’re in the mood for.</span></button>
        </div>
        {unchosen && <p className="pill bad" role="alert" style={{ display: 'block', margin: '8px 0 0' }}>First, choose who sees Mallow.</p>}
      </div>
      {solo ? <div className="field">
        <span className="lbl">When do you want to meet?</span>
        <div className="row meet-window">
          <input type="date" aria-label="Day" min={today} value={v.date} required onChange={(e) => set({ date: e.target.value })} />
          <input type="time" aria-label="Time" step={900} value={v.time} required onChange={(e) => set({ time: e.target.value })} style={{ maxWidth: 140 }} />
        </div>
        <HolidayLine date={v.date} />
        <p className="small muted" style={{ margin: '4px 0 0' }}>You can change it later if they’d like another time.</p>
      </div> : <div className="field">
        <span className="lbl">When are you free?</span>
        <div className="row meet-window">
          <input type="date" aria-label="Day" min={today} value={v.date} required onChange={(e) => set({ date: e.target.value })} />
          <label className="row small" style={{ gap: 6, flexWrap: 'nowrap' }}>From <input type="time" aria-label="Free from" step={900} value={v.time} required onChange={(e) => set({ time: e.target.value })} style={{ maxWidth: 140 }} /></label>
          <label className="row small" style={{ gap: 6, flexWrap: 'nowrap' }}>until <input type="time" aria-label="Free until" step={900} value={v.until} required onChange={(e) => set({ until: e.target.value })} style={{ maxWidth: 140 }} /></label>
        </div>
        <HolidayLine date={v.date} />
        <p className="small muted" style={{ margin: '4px 0 0' }}>They pick a start time inside this window. Give at least an hour.</p>
      </div>}
      <PrefsFields v={v} set={set} solo={!!solo} />
      {err && <p className="pill bad" role="alert" style={{ display: 'block' }}>{err}</p>}
      <button className="btn" disabled={busy}>{solo ? (busy ? 'Finding a spot…' : 'Find a spot') : busy ? 'Making your link…' : solo === false ? 'Get our link' : 'Pick a spot'} <span className="arrow" aria-hidden="true">→</span></button>
      {solo !== null && <p className="small muted" style={{ margin: 0 }}>{solo ? 'Next you’ll see one spot, and a message you can send as your own.' : 'Next you’ll send them a link. Mallow picks once they answer.'}</p>}
    </form>
  );
}
