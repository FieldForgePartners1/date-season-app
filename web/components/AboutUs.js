'use client';
import { RULES } from '../lib/scheduleText';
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
  const who = [['planner', v.names.planner || 'You'], ['partner', v.names.partner || (vibe === 'friends' ? 'Your friend' : 'Your partner')]];

  if (v.kept && v.profile.family && v.profile.family.youngest !== 'adults') return null; // nothing left to set
  return (
    <details className="card settings-card" style={{ marginBottom: 16 }}>
      <summary className="row" style={{ justifyContent: 'space-between' }}>
        <span><strong>{v.kept ? 'Settings for new plans' : 'Settings for new clues'}</strong><br /><span className="small muted">{v.profile.family ? (v.kept ? 'Ages' : 'How clues arrive, puzzles') : v.kept ? 'Vibe, ages' : `Vibe, how clues arrive, puzzles${v.group ? '' : ', ages'}`}</span></span>
        <span className="small muted" role="status">{msg}</span>
      </summary>
      <div className="stack" style={{ marginTop: 14 }}>
      <p className="small muted" style={{ margin: 0 }}>Changes apply to {v.kept ? '' : 'clues written from now on and to '}any {v.group || v.profile.family ? 'adventure' : 'date'} you re-plan.</p>
      {!v.group && !v.profile.family && <>
      <div>
        <p className="small" style={{ margin: '0 0 8px' }}><strong>What kind of plans</strong></p>
        <div className="chips" role="radiogroup" aria-label="What kind of plans">
          {[['romantic', 'Romantic'], ['playful', 'Fun and playful'], ['friends', 'Just friends']].map(([k, l]) => (
            <button key={k} type="button" role="radio" aria-checked={vibe === k} aria-pressed={vibe === k} className="chip" onClick={() => vibe !== k && save({ vibe: k }, 'Saved. New clues and re-planned dates will match.')}>{l}</button>
          ))}
        </div>
        {vibe === 'friends' && <p className="small muted" style={{ margin: '8px 0 0' }}>Strictly platonic: no flirting or romance in any clue or challenge. We check every one.</p>}
      </div>
      </>}
      {!v.kept && <><div>
        <p className="small" style={{ margin: '0 0 8px' }}><strong>How clues arrive</strong></p>
        <div className="chips" role="radiogroup" aria-label="How clues arrive">
          {[['sequence', 'Three clues'], ['single', 'One clue']].map(([k, l]) => (
            <button key={k} type="button" role="radio" aria-checked={style === k} className="chip" aria-pressed={style === k} onClick={() => style !== k && save({ clueStyle: k }, k === 'sequence' ? 'Three clues on. Codes go out two days before each date.' : 'One clue per date, the morning of.')}>{l}</button>
          ))}
        </div>
        <p className="small muted" style={{ margin: '8px 0 0' }}>
          {RULES[style === 'sequence' ? 'sequence' : 'single']}
        </p>
      </div>
      <div>
        <p className="small" style={{ margin: '0 0 8px' }}><strong>The riddle comes as</strong></p>
        <div className="chips" role="radiogroup" aria-label="The riddle comes as">
          {[['riddle', 'A riddle'], ['wordsearch', 'Word search'], ['crossword', 'Mini crossword'], ['mix', 'Mix it up']].map(([k, l]) => (
            <button key={k} type="button" role="radio" aria-checked={(v.profile.puzzleStyle ?? 'riddle') === k} className="chip" aria-pressed={(v.profile.puzzleStyle ?? 'riddle') === k} onClick={() => (v.profile.puzzleStyle ?? 'riddle') !== k && save({ puzzleStyle: k }, k === 'riddle' ? 'Riddles it is.' : 'Done. The riddle stage now opens as a puzzle (the riddle stays as a backup).')}>{l}</button>
          ))}
        </div>
      </div>
      </>}
      {!v.group && (!v.profile.family || v.profile.family.youngest === 'adults') && <div>
        <p className="small" style={{ margin: '0 0 8px' }}><strong>Ages</strong> <span className="muted">(optional, helps pick places that fit)</span></p>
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
      </div>}
      </div>
    </details>
  );
}
