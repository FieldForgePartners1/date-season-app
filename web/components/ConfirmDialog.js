'use client';
// The one way to confirm something that can't be taken back: say what is lost, name the action on the
// button, and start on Cancel so a stray Enter does nothing. Never pair it with a second confirmation.
import { useId, useRef, useState } from 'react';
import Sheet from './Sheet';

export default function ConfirmDialog({ open, title, children, action, danger = false, onConfirm, onClose }) {
  const id = useId();
  const cancel = useRef();
  const [busy, setBusy] = useState(false);
  const go = async () => { setBusy(true); try { await onConfirm(); } finally { setBusy(false); } };
  return (
    <Sheet open={open} onClose={onClose} labelledBy={id} initialFocus={cancel}>
      <h2 id={id} style={{ margin: 0 }}>{title}</h2>
      <div className="muted">{children}</div>
      <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
        <button ref={cancel} type="button" className="btn ghost small" onClick={onClose}>Cancel</button>
        <button type="button" className={`btn small ${danger ? 'destroy' : ''}`} disabled={busy} onClick={go}>{busy ? 'One moment…' : action}</button>
      </div>
    </Sheet>
  );
}
