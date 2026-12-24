'use client';
import { useState } from 'react';
import { count } from '../../components/Visit';
import { PrefsFields, usePrefs, post } from '../../components/MeetForm';

const nextFriday = () => {
  const d = new Date(); d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7 || 7));
  return d.toLocaleDateString('en-CA');
};

export default function MeetStart() {
  const [v, set] = usePrefs({ date: nextFriday(), time: '17:00', until: '21:00' });
  const [solo, setSolo] = useState(null); // their call, never ours: it decides whether the other person hears about Mallow
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const today = new Date().toLocaleDateString('en-CA');
  async function go(e) {
    e.preventDefault();
    if (solo === null) { setErr('First, choose who sees Mallow.'); return; }
    setBusy(true); setErr('');
    const j = await post('/api/meet', solo ? { ...v, solo: true, until: undefined } : v);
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
      <div className="field">
        <span className="lbl" id="l-solo">Who sees Mallow?</span>
        <div className="grid2" role="group" aria-labelledby="l-solo">
          <button type="button" className="choice" aria-pressed={solo === true} onClick={() => { setSolo(true); setErr(''); }}><strong>Just me</strong><span className="muted small">Get a spot now and suggest it yourself. They never see Mallow.</span></button>
          <button type="button" className="choice" aria-pressed={solo === false} onClick={() => { setSolo(false); setErr(''); }}><strong>Both of us</strong><span className="muted small">Send a link. You each add what works, and Mallow picks for you both.</span></button>
        </div>
      </div>
      {solo ? <div className="field">
        <span className="lbl">When do you want to meet?</span>
        <div className="row meet-window">
          <input type="date" aria-label="Day" min={today} value={v.date} required onChange={(e) => set({ date: e.target.value })} />
          <input type="time" aria-label="Time" step={900} value={v.time} required onChange={(e) => set({ time: e.target.value })} style={{ maxWidth: 140 }} />
        </div>
        <p className="small muted" style={{ margin: '4px 0 0' }}>You can change it later if they’d like another time.</p>
      </div> : <div className="field">
        <span className="lbl">When are you free?</span>
        <div className="row meet-window">
          <input type="date" aria-label="Day" min={today} value={v.date} required onChange={(e) => set({ date: e.target.value })} />
          <label className="row small" style={{ gap: 6, flexWrap: 'nowrap' }}>From <input type="time" aria-label="Free from" step={900} value={v.time} required onChange={(e) => set({ time: e.target.value })} style={{ maxWidth: 140 }} /></label>
          <label className="row small" style={{ gap: 6, flexWrap: 'nowrap' }}>until <input type="time" aria-label="Free until" step={900} value={v.until} required onChange={(e) => set({ until: e.target.value })} style={{ maxWidth: 140 }} /></label>
        </div>
        <p className="small muted" style={{ margin: '4px 0 0' }}>They pick a start time inside this window. Give at least an hour.</p>
      </div>}
      <PrefsFields v={v} set={set} solo={!!solo} />
      {err && <p className="pill bad" role="alert" style={{ display: 'block' }}>{err}</p>}
      <button className="btn" disabled={busy}>{solo ? (busy ? 'Finding a spot…' : 'Find a spot') : busy ? 'Making your link…' : solo === false ? 'Get our link' : 'Pick a spot'} <span className="arrow" aria-hidden="true">→</span></button>
      {solo !== null && <p className="small muted" style={{ margin: 0 }}>{solo ? 'Next you’ll see one spot, and a message you can send as your own.' : 'Next you’ll send them a link. Mallow picks once they add what works for them.'}</p>}
    </form>
  );
}
