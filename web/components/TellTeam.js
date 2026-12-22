'use client';
// Pilot feedback for the Mallow team: what broke, what confused, ideas, what they loved. Type or speak.
import { useState } from 'react';
import useSpeech, { MicButton } from './useSpeech';

export const KINDS = [['bug', 'Something broke'], ['confusing', 'Confusing'], ['idea', 'Idea'], ['praise', 'Loved it']];

export default function TellTeam({ url, page, initial = null, onSent }) {
  const [kind, setKind] = useState(initial?.kind ?? 'idea');
  const [text, setText] = useState(initial?.text ?? '');
  const [state, setState] = useState('');
  const speech = useSpeech({ onText: (t) => setText((x) => (x ? `${x} ${t}` : t)) });
  if (state === 'sent') return <p className="speech" style={{ margin: 0 }}>Sent to the team. Thank you, this is exactly what we need during the pilot.</p>;
  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="chips" role="radiogroup" aria-label="What kind of note">
        {KINDS.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={kind === k} aria-pressed={kind === k} className="chip" onClick={() => setKind(k)}>{l}</button>)}
      </div>
      <textarea rows={3} value={text + (speech.interim ? ` ${speech.interim}` : '')} onChange={(e) => setText(e.target.value)} maxLength={2000} aria-label="Your note for the team"
        placeholder={kind === 'bug' ? 'What were you doing, and what happened?' : kind === 'confusing' ? 'What did you expect instead?' : kind === 'idea' ? 'What would make this better?' : 'What did you love?'} />
      <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
        <MicButton speech={speech} label="Speak instead" />
        <button type="button" className="btn small" disabled={!text.trim() || state === 'sending'} onClick={async () => {
          speech.stop(); setState('sending');
          try {
            const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind, text, page }) });
            const j = await r.json(); setState(j.ok ? 'sent' : j.error ?? 'Could not send.'); if (j.ok) onSent?.();
          } catch { setState('Could not send. Try again.'); }
        }}>{state === 'sending' ? 'Sending…' : 'Send to the team'}</button>
      </div>
      {state && !['sending', 'sent'].includes(state) && <p className="small error" style={{ margin: 0 }}>{state}</p>}
      <p className="small muted" style={{ margin: 0 }}>Goes straight to the people building Mallow, with the page you’re on. Nothing about your dates changes.</p>
    </div>
  );
}
