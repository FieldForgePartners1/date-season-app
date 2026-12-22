'use client';
// Speak your answer: talk about what you two like; we pull out interests, special words and things to avoid,
// show them back, and add only what you keep.
import { useState } from 'react';
import useSpeech, { MicButton } from '../../components/useSpeech';

export default function SpeakAbout({ onAdd }) {
  const [said, setSaid] = useState('');
  const [busy, setBusy] = useState(false);
  const [heard, setHeard] = useState(null);
  const [keep, setKeep] = useState(new Set());
  const [error, setError] = useState('');
  const [answers, setAnswers] = useState({});
  const speech = useSpeech({ onText: (t) => setSaid((x) => (x ? `${x} ${t}` : t)) });

  // Follow-up answers are added to what they said and the whole thing is read again.
  async function understand(extra = '') {
    speech.stop(); setBusy(true); setError('');
    const text = extra ? `${said}\n${extra}` : said;
    if (extra) setSaid(text);
    try {
      const r = await fetch('/api/listen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
      const j = await r.json();
      if (!j.ok) setError(j.error);
      else {
        setHeard(j); setAnswers({});
        setKeep(new Set([...j.interests.map((x) => `i:${x}`), ...j.keywords.map((x) => `k:${x}`), ...j.limits.map((x) => `l:${x}`), ...(j.about ? ['a'] : [])]));
      }
    } catch { setError('Could not reach the server.'); }
    setBusy(false);
  }
  const toggle = (k) => setKeep((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; });
  const Group = ({ title, items, p }) => items.length > 0 && (
    <div><p className="small" style={{ margin: '0 0 6px' }}><strong>{title}</strong></p>
      <div className="chips">{items.map((x) => <button key={x} type="button" className="chip" aria-pressed={keep.has(`${p}:${x}`)} onClick={() => toggle(`${p}:${x}`)}>{x}</button>)}</div></div>
  );

  return (
    <div className="speak card stack">
      <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
        <p style={{ margin: 0 }}><strong>Rather just talk?</strong> <span className="small muted">Tell Mallow what you two love, hate and laugh about.</span></p>
      </div>
      {!heard && <>
        <textarea rows={3} value={said + (speech.interim ? ` ${speech.interim}` : '')} onChange={(e) => setSaid(e.target.value)} aria-label="Tell us about you two" placeholder="We met at a trivia night, she's obsessed with pancakes, I hate heights, we love live music and bad movies…" maxLength={3000} />
        <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
          {speech.supported ? <MicButton speech={speech} label="Speak your answer" /> : <span className="small muted">Type it, or use your keyboard’s mic.</span>}
          <button type="button" className="btn small" disabled={busy || said.trim().length < 8} onClick={() => understand()}>{busy ? 'Listening back…' : 'Use this'}</button>
        </div>
        {(speech.error || error) && <p className="small error" style={{ margin: 0 }}>{speech.error || error}</p>}
      </>}
      {heard && <>
        <p className="small muted" style={{ margin: 0 }}>Here’s what I heard. Tap anything that’s wrong to drop it.</p>
        <Group title="You enjoy" items={heard.interests} p="i" />
        <Group title="Words to hide in the clues" items={heard.keywords} p="k" />
        <Group title="Avoid" items={heard.limits} p="l" />
        {heard.followUps?.length > 0 && (
          <div className="followups">
            <p className="small" style={{ margin: 0 }}><strong>Tell me a bit more?</strong> <span className="muted">Optional, but it makes the dates better.</span></p>
            {heard.followUps.map((q, i) => (
              <label key={q} className="small">{q}
                <input value={answers[i] ?? ''} maxLength={200} onChange={(e) => setAnswers({ ...answers, [i]: e.target.value })} placeholder="Your answer" />
              </label>
            ))}
            {Object.values(answers).some((x) => x.trim()) && (
              <button type="button" className="btn ghost small" disabled={busy} onClick={() => understand(heard.followUps.map((q, i) => (answers[i]?.trim() ? `(Asked: ${q}) ${answers[i].trim()}` : '')).filter(Boolean).join('\n'))}>
                {busy ? 'Listening back…' : 'Update with my answers'}
              </button>
            )}
          </div>
        )}
        {heard.about && <label className="check small"><input type="checkbox" checked={keep.has('a')} onChange={() => toggle('a')} /><span>Note for the planner: “{heard.about}”</span></label>}
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="btn small" onClick={() => {
            const pick = (p, arr) => arr.filter((x) => keep.has(`${p}:${x}`));
            onAdd({ interests: pick('i', heard.interests), keywords: pick('k', heard.keywords), limits: pick('l', heard.limits), about: keep.has('a') ? heard.about : '' });
            setHeard(null); setSaid('');
          }}>Add these</button>
          <button type="button" className="btn ghost small" onClick={() => setHeard(null)}>Say it again</button>
        </div>
      </>}
    </div>
  );
}
