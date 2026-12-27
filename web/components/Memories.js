'use client';
// The couple's memories: photos and videos from their dates, private to the two of them.
// Uploads go straight to the private store when it is set up (big videos are fine), or through the server locally.
import ConfirmDialog from './ConfirmDialog';
import ShareMemory from './ShareMemory';
import MallowPin, { costumeFor } from './MallowPin';
import { useEffect, useRef, useState } from 'react';

const fmtShort = (d) => new Date(`${d}T12:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

// brand = { theme, palette }: photos and videos get the Mallow + site badge before upload.
export function useMemories(token, enabled, brand = null) {
  const [state, setState] = useState({ memories: [], canUpload: false, prefix: '', direct: false, loaded: false });
  const [busy, setBusy] = useState(null); // { name, pct }
  const [error, setError] = useState('');
  useEffect(() => {
    if (!enabled) return;
    fetch(`/api/s/${token}/memories`).then((r) => r.json()).then((j) => setState({ ...j, loaded: true })).catch(() => {});
  }, [token, enabled]);

  async function add(file, meta = {}) {
    setError('');
    if (!/^(image|video)\//.test(file.type)) { setError('Photos and videos only.'); return null; }
    setBusy({ name: file.name, pct: 0 });
    if (brand) {
      try {
        const { stampImage, stampVideo } = await import('./stamp');
        if (/^image\//.test(file.type) && !/gif|svg/.test(file.type)) { setBusy({ name: 'Adding Mallow…', pct: 0 }); file = await stampImage(file, brand); }
        else if (/^video\//.test(file.type)) {
          setBusy({ name: 'Adding Mallow to your video…', pct: 0 });
          file = (await stampVideo(file, brand, (pct) => setBusy({ name: 'Adding Mallow to your video…', pct }))) ?? file;
        }
      } catch { /* upload the original rather than lose the moment */ }
      setBusy({ name: file.name, pct: 0 });
    }
    try {
      let res;
      if (state.direct) {
        const { upload } = await import('@vercel/blob/client');
        const safe = file.name.replace(/[^\w.-]+/g, '-').slice(-60) || 'memory';
        const b = await upload(`${state.prefix}${safe}`, file, {
          access: 'private', handleUploadUrl: `/api/s/${token}/upload`, multipart: file.size > 20e6,
          onUploadProgress: ({ percentage }) => setBusy({ name: file.name, pct: Math.round(percentage) }),
        });
        res = await fetch(`/api/s/${token}/memories`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pathname: b.pathname, ...meta }) });
      } else {
        const fd = new FormData(); fd.append('file', file); fd.append('meta', JSON.stringify(meta));
        res = await fetch(`/api/s/${token}/memories`, { method: 'POST', body: fd });
      }
      const j = await res.json();
      if (!j.ok) { setError(j.error ?? 'Upload failed.'); return null; }
      setState((s) => ({ ...s, memories: j.memories }));
      return j.memory;
    } catch (e) {
      setError(/too large|size/i.test(e.message) ? 'That file is too big (photos 25 MB, videos 250 MB).' : 'Upload failed. Check your connection and try again.');
      return null;
    } finally { setBusy(null); }
  }
  async function change(method, payload) {
    setError('');
    try {
      const r = await fetch(`/api/s/${token}/memories`, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const j = await r.json(); if (j.memories) setState((s) => ({ ...s, memories: j.memories })); else setError(j.error ?? 'That didn’t save. Try again.');
    } catch { setError('That didn’t save. Check your connection and try again.'); }
  }
  return { ...state, busy, error, add, remove: (id) => change('DELETE', { id }), share: (id, on) => change('PATCH', { id, shareWithTeam: on }) };
}

// A hidden file picker behind any button.
export function PickFile({ accept = 'image/*,video/*', onFile, children, className = 'btn ghost small', disabled }) {
  const ref = useRef();
  return (
    <>
      <button type="button" className={className} disabled={disabled} onClick={() => ref.current.click()}>{children}</button>
      <input ref={ref} type="file" accept={accept} hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f); }} />
    </>
  );
}

export default function Memories({ mem, dates, n = { one: 'date', many: 'dates' }, theme, minors = false }) {
  const [open, setOpen] = useState(null);
  const [tag, setTag] = useState('');
  const [deleting, setDeleting] = useState(false);
  if (!mem.loaded) return null;
  const shown = mem.memories.find((m) => m.id === open);
  return (
    <section className="card stack" aria-labelledby="mem-h">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2 id="mem-h" style={{ margin: 0 }}>Your memories</h2>
        <span className="small muted">Only people with your links can see these.</span>
      </div>
      {mem.memories.length === 0 && <p className="small muted" style={{ margin: 0 }}>Photos and videos from your {n.many} live here. The challenge ones count as proof.</p>}
      {mem.memories.length > 0 && (
        <div className="mem-grid">
          {mem.memories.map((m, i) => (
            <button key={m.id} type="button" className="mem" onClick={() => setOpen(m.id)} aria-label={`Open ${m.kind}${m.caption ? `: ${m.caption}` : ''}`}>
              {m.kind === 'photo' ? <img src={m.src} alt="" loading="lazy" /> : <video src={`${m.src}#t=0.1`} preload="metadata" muted playsInline />}
              {m.kind === 'video' && <span className="mem-badge">Video</span>}
              <MallowPin costume={costumeFor(i, theme)} />
            </button>
          ))}
        </div>
      )}
      {mem.canUpload && (
        <div className="row" style={{ gap: 10 }}>
          <PickFile onFile={(f) => mem.add(f, { date: tag || null })} disabled={!!mem.busy}>{mem.busy ? `Uploading… ${mem.busy.pct}%` : 'Add a photo or video'}</PickFile>
          {dates.length > 0 && (
            <select aria-label="Which date is it from?" value={tag} onChange={(e) => setTag(e.target.value)} style={{ width: 'auto' }}>
              <option value="">Any {n.one}</option>
              {dates.map((d) => <option key={d.date} value={d.date}>{fmtShort(d.date)}</option>)}
            </select>
          )}
        </div>
      )}
      {mem.error && <p className="error small" role="alert" style={{ margin: 0 }}>{mem.error}</p>}

      <ConfirmDialog open={deleting && !!shown} danger title={`Delete this ${shown?.kind ?? 'photo'}?`} action="Delete for good" onClose={() => setDeleting(false)} onConfirm={async () => { await mem.remove(shown.id); setDeleting(false); setOpen(null); }}>
        It disappears for everyone with your links. It can’t be undone.
      </ConfirmDialog>
      {shown && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label="Memory" onClick={(e) => e.target === e.currentTarget && setOpen(null)}>
          <div className="lightbox-inner">
            {shown.kind === 'photo' ? <img src={shown.src} alt={shown.caption || 'Memory'} /> : <video src={shown.src} controls playsInline autoPlay />}
            <ShareMemory key={shown.id} src={shown.src} kind={shown.kind} minors={minors} />
            <div className="row" style={{ justifyContent: 'space-between', gap: 10 }}>
              {!minors && <label className="check small" style={{ margin: 0 }}>
                <input type="checkbox" checked={shown.shareWithTeam} onChange={(e) => mem.share(shown.id, e.target.checked)} />
                <span>OK to share with the Mallow team</span>
              </label>}
              <span className="row" style={{ gap: 8 }}>
                <button type="button" className="btn ghost small danger" onClick={() => setDeleting(true)}>Delete</button>
                <button type="button" className="btn ghost small" onClick={() => setOpen(null)}>Close</button>
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

// Feedback about the app, from the couple or the planner.
export function Feedback({ url, who = 'you', minors = false }) {
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [fix, setFix] = useState('');
  const [quote, setQuote] = useState({ ok: false, name: '', town: '' });
  const [state, setState] = useState(''); // '', 'sending', 'sent', or an error
  const canQuote = !minors && rating >= 4 && text.trim().length >= 8;
  if (state === 'sent') return <section className="card"><p style={{ margin: 0 }}><strong>Thank you.</strong> Every note gets read, and it shapes what we build next.</p></section>;
  return (
    <section className="card stack" aria-labelledby="fb-h">
      <h2 id="fb-h" style={{ margin: 0 }}>How’s Mallow for {who}?</h2>
      <div className="stars" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} of 5`} className={n <= rating ? 'on' : ''} onClick={() => setRating(n)}>♥</button>
        ))}
      </div>
      <label className="stack tight" style={{ gap: 6 }}>
        <span><strong>What would you tell a friend about your Mallow date?</strong></span>
        <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="In your own words" maxLength={2000} />
      </label>
      <label className="stack tight" style={{ gap: 6 }}>
        <span className="small">Anything confusing or missing? <span className="muted">(optional, just for us)</span></span>
        <textarea rows={2} value={fix} onChange={(e) => setFix(e.target.value)} maxLength={1000} />
      </label>
      {canQuote && (
        <div className="quote-me">
          <label className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
            <input type="checkbox" checked={quote.ok} onChange={(e) => setQuote({ ...quote, ok: e.target.checked })} />
            <span><strong>Can we quote you?</strong> <span className="muted small">Your answer to the friend question, exactly as written, on the Mallow homepage.</span></span>
          </label>
          {quote.ok && (
            <div className="grid2 tight">
              <input value={quote.name} onChange={(e) => setQuote({ ...quote, name: e.target.value })} maxLength={40} placeholder="Name to show (e.g. Sam & Alex)" aria-label="Name to show" />
              <input value={quote.town} onChange={(e) => setQuote({ ...quote, town: e.target.value })} maxLength={60} placeholder="Town (optional)" aria-label="Town to show" />
            </div>
          )}
          {quote.ok && <p className="small muted" style={{ margin: 0 }}>Blank name shows “A pilot couple”. Changed your mind later? Tell the developer and it comes down.</p>}
        </div>
      )}
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="small muted">{state && state !== 'sending' ? state : 'Goes to the developer.'}</span>
        <button type="button" className="btn small ghost" disabled={state === 'sending' || (!rating && !text.trim() && !fix.trim())} onClick={async () => {
          setState('sending');
          try {
            const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rating, text, fix, quote: canQuote && quote.ok ? quote : undefined }) });
            const j = await r.json(); setState(j.ok ? 'sent' : j.error ?? 'Could not send.');
          } catch { setState('Could not send. Try again.'); }
        }}>{state === 'sending' ? 'Sending…' : 'Send'}</button>
      </div>
    </section>
  );
}
