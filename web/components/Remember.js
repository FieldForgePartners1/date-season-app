'use client';
// Each plan's private link is the key (accounts just keep a list of them). This phone remembers the links it has opened,
// so the home page can offer "pick up where you left off". Stored only on this device.
import { useEffect, useState } from 'react';
import { DRAFT, readDraft } from '../lib/draft';

const KEY = 'mallow:places';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };

export const places = read;

export function remember({ kind, token, title, label }) {
  try {
    const list = read().filter((x) => x.token !== token);
    list.unshift({ kind, token, title: String(title ?? '').slice(0, 80), label: String(label ?? '').slice(0, 80), at: Date.now() });
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 6)));
  } catch { /* private mode: nothing to remember */ }
}

export function forget(token) {
  try { localStorage.setItem(KEY, JSON.stringify(read().filter((x) => x.token !== token))); } catch { /* ignore */ }
}

// Mount on a page to remember it.
export function RememberMe(props) {
  useEffect(() => { remember(props); }, [props.token]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

// Home page: links this phone has opened, plus an unfinished signup.
// "My dates" in the header: a small menu of this phone's plans and any half-finished signup.
// It drops down over the page, so it never moves the layout.
export default function WelcomeBack() {
  const [list, setList] = useState(null);
  const [draft, setDraft] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setList(read());
    try { setDraft(!!readDraft(localStorage.getItem(DRAFT))); } catch { /* ignore */ }
  }, []);
  useEffect(() => {
    if (!open) return;
    const close = (e) => { if (!e.target.closest?.('.wb-menu')) setOpen(false); };
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    // Listen from the next tick, so the click that opened the menu doesn't also close it.
    const t = setTimeout(() => { document.addEventListener('click', close); document.addEventListener('keydown', esc); }, 0);
    return () => { clearTimeout(t); document.removeEventListener('click', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  if (!list || (!list.length && !draft)) return null;
  const n = list.length + (draft ? 1 : 0);
  return (
    <div className="wb-menu">
      <button type="button" className="wb-btn" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        Welcome back <span className="wb-count">{n}</span>
      </button>
      {open && (
        <div className="wb-panel" role="menu">
          {draft && <a role="menuitem" href="/start"><strong>Finish planning</strong><span className="muted small">Saved on this phone</span></a>}
          {list.map((x) => (
            <div key={x.token} className="wb-item">
              <a role="menuitem" href={`/${x.kind === 'planner' ? 'p' : 's'}/${x.token}`}><strong>{x.title || 'Your dates'}</strong>
                <span className="muted small">{x.kind === 'planner' ? 'Planner page' : 'Secret dates'}{x.label ? ` · ${x.label}` : ''}</span></a>
              <button type="button" className="linkish small" aria-label={`Forget ${x.title || 'this'} on this phone`} onClick={() => { forget(x.token); setList(read()); }}>Forget</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
