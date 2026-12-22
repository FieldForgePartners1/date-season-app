'use client';
// Planner page: season settings that shape what comes next. Age ranges and how clues arrive.
import { useState } from 'react';

const AGES = ['18–24', '25–34', '35–44', '45–54', '55–64', '65+'];

export default function AboutUs({ v, token, onView }) {
  const [msg, setMsg] = useState('');
  const save = async (change, done) => {
    setMsg('Saving…');
    try {
      const r = await fetch(`/api/p/${token}/settings`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(change) });
      const j = await r.json();
      if (j.view) onView(j.view);
      setMsg(j.ok ? done : j.error ?? 'Could not save.');
    } catch { setMsg('Could not reach the server.'); }
    setTimeout(() => setMsg(''), 3000);
  };
  const ages = v.profile.ages ?? {};
  const setAge = (who, val) => save({ ages: { ...ages, [who]: ages[who] === val ? null : val } }, 'Saved. New clues and re-planned dates will use it.');
  const style = v.profile.clueStyle ?? 'single';
  const vibe = v.profile.vibe ?? 'romantic';
  const who = [['planner', v.names.planner || 'You'], ['partner', v.names.partner || 'Your partner']];

  return (
    <section className="card stack" style={{ marginBottom: 16 }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>About you two</h2>
        <span className="small muted" role="status">{msg}</span>
      </div>
      <div>
        <p className="small" style={{ margin: '0 0 8px' }}><strong>Ages</strong> <span className="muted">Optional. It helps us pitch the places, the jokes and the pace.</span></p>
        <div className="stack" style={{ gap: 10 }}>
          {who.map(([k, name]) => (
            <div key={k} className="agerow">
              <span className="small">{name}</span>
              <div className="chips" role="group" aria-label={`${name}'s age range`}>
                {AGES.map((a) => <button key={a} type="button" className="chip" aria-pressed={ages[k] === a} onClick={() => setAge(k, a)}>{a}</button>)}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div>
        <p className="small" style={{ margin: '0 0 8px' }}><strong>What kind of dates</strong></p>
        <div className="chips" role="radiogroup" aria-label="What kind of dates">
          {[['romantic', 'Romantic'], ['playful', 'Fun and playful'], ['friends', 'Just friends']].map(([k, l]) => (
            <button key={k} type="button" role="radio" aria-checked={vibe === k} aria-pressed={vibe === k} className="chip" onClick={() => vibe !== k && save({ vibe: k }, 'Saved. New clues and re-planned dates will match.')}>{l}</button>
          ))}
        </div>
        {vibe === 'friends' && <p className="small muted" style={{ margin: '8px 0 0' }}>Strictly platonic: no flirting or romance in any clue or challenge. We check every one.</p>}
      </div>
      <div>
        <p className="small" style={{ margin: '0 0 8px' }}><strong>How clues arrive</strong></p>
        <div className="chips" role="radiogroup" aria-label="How clues arrive">
          {[['sequence', 'Sequence: code → cryptic → easy'], ['single', 'One clue on the morning']].map(([k, l]) => (
            <button key={k} type="button" role="radio" aria-checked={style === k} className="chip" aria-pressed={style === k} onClick={() => style !== k && save({ clueStyle: k }, k === 'sequence' ? 'Sequence on. Codes go out two days before each date.' : 'One clue per date, at 7am.')}>{l}</button>
          ))}
        </div>
        <p className="small muted" style={{ margin: '8px 0 0' }}>
          {style === 'sequence' ? 'Two days before: a coded version of the answer (20 points). 7am on the day: the cryptic clue (10). Three hours before: the easy clue (5). Solving early never gives away the place before the day.' : 'Each clue opens at 7am on the day. A hint costs 2 points.'}
        </p>
      </div>
    </section>
  );
}
