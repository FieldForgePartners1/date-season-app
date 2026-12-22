'use client';
import { useState } from 'react';
import { PrefsFields, usePrefs, post } from '../../components/MeetForm';

const nextFriday = () => {
  const d = new Date(); d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7 || 7));
  return d.toLocaleDateString('en-CA');
};

export default function MeetStart() {
  const [v, set] = usePrefs({ date: nextFriday(), time: '18:00' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const today = new Date().toLocaleDateString('en-CA');
  async function go(e) {
    e.preventDefault();
    setBusy(true); setErr('');
    const j = await post('/api/meet', v);
    if (j.token) {
      try { localStorage.setItem('mallow-meet', j.token); } catch {}
      location.href = `/m/${j.token}?new=1`;
      return;
    }
    setBusy(false); setErr(j.error ?? 'That didn’t work. Try again?');
  }
  return (
    <form className="card stack meet-form" onSubmit={go}>
      <div className="field">
        <span className="lbl">When</span>
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <input type="date" aria-label="Day" min={today} value={v.date} required onChange={(e) => set({ date: e.target.value })} />
          <input type="time" aria-label="Time" step={900} value={v.time} required onChange={(e) => set({ time: e.target.value })} style={{ maxWidth: 140 }} />
        </div>
        <p className="small muted" style={{ margin: '4px 0 0' }}>They can suggest another time.</p>
      </div>
      <PrefsFields v={v} set={set} />
      {err && <p className="pill bad" role="alert" style={{ display: 'block' }}>{err}</p>}
      <button className="btn" disabled={busy}>{busy ? 'Making your link…' : 'Get our link'} <span className="arrow" aria-hidden="true">→</span></button>
      <p className="small muted" style={{ margin: 0 }}>Next you’ll send them a link. Mallow picks once they add what works for them.</p>
    </form>
  );
}
