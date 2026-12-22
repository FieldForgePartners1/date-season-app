'use client';
// The couple's Mallow: ask a question (spoiler-safe) or tell the team. Opened by holding Mallow or the button.
import { useState } from 'react';
import useSpeech, { MicButton } from './useSpeech';
import TellTeam from './TellTeam';

export default function CoupleAsk({ token, open, onOpen, onClose, onMood }) {
  const [tab, setTab] = useState('ask');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState(null);
  const [note, setNote] = useState(null);
  const speech = useSpeech({ onText: (t) => setText((x) => (x ? `${x} ${t}` : t)) });
  async function ask() {
    speech.stop(); setBusy(true); onMood?.('think');
    try {
      const r = await fetch(`/api/s/${token}/ask`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
      const j = await r.json(); setAnswer(j.ok ? j : { reply: j.error }); onMood?.(j.ok ? 'giggle' : 'oops');
    } catch { setAnswer({ reply: 'I couldn’t reach the server.' }); }
    setBusy(false);
  }
  return (
    <>
      <button type="button" className="ask-fab" onClick={onOpen} aria-haspopup="dialog">Ask Mallow</button>
      {open && (
        <div className="sheet-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
          <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="cask-h">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <h2 id="cask-h" style={{ margin: 0 }}>Ask Mallow</h2>
              <button type="button" className="linkish" onClick={onClose}>Close</button>
            </div>
            <div className="tabs" role="tablist" aria-label="What is this about?">
              <button type="button" role="tab" aria-selected={tab === 'ask'} onClick={() => setTab('ask')}>About our dates</button>
              <button type="button" role="tab" aria-selected={tab === 'team'} onClick={() => setTab('team')}>Tell the developer</button>
            </div>
            {tab === 'team' && <TellTeam key={note ? 'n' : 'e'} url={`/api/s/${token}/feedback`} page="couple page" initial={note} onSent={() => onMood?.('love')} />}
            {tab === 'ask' && <>
              {answer && <p className="speech" style={{ margin: 0 }}>{answer.reply}</p>}
              {answer?.teamNote && <button type="button" className="btn small" style={{ justifySelf: 'start' }} onClick={() => { setNote(answer.teamNote); setTab('team'); }}>Send to the developer</button>}
              <textarea rows={2} value={text + (speech.interim ? ` ${speech.interim}` : '')} onChange={(e) => setText(e.target.value)} maxLength={600} aria-label="Your question for Mallow" placeholder="What time does the next clue arrive? What should we wear?" />
              <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
                <MicButton speech={speech} label="Speak instead" />
                <button type="button" className="btn small" disabled={!text.trim() || busy} onClick={async () => { await ask(); setText(''); }}>{busy ? 'Thinking…' : 'Ask'}</button>
              </div>
              <p className="small muted" style={{ margin: 0 }}>No spoilers. Mallow only knows what your page shows.</p>
            </>}
          </div>
        </div>
      )}
    </>
  );
}
