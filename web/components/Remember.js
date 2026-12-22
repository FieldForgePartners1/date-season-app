'use client';
// No accounts: each plan's private link is the key. This phone remembers the links it has opened,
// so the home page can offer "pick up where you left off". Stored only on this device.
import { useEffect, useState } from 'react';

const KEY = 'mallow:places';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };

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
export default function WelcomeBack() {
  const [list, setList] = useState(null);
  const [draft, setDraft] = useState(false);
  useEffect(() => {
    setList(read());
    try { setDraft(!!localStorage.getItem('mallow:signup')); } catch { /* ignore */ }
  }, []);
  if (!list || (!list.length && !draft)) return null;
  return (
    <section className="card welcome-back" aria-labelledby="wb-h">
      <h2 id="wb-h" style={{ margin: 0, fontSize: '1.25rem' }}>Welcome back</h2>
      <ul>
        {draft && <li><a href="/start">Finish planning your month</a><span className="muted small">Your answers are saved on this phone</span></li>}
        {list.map((x) => (
          <li key={x.token}>
            <a href={`/${x.kind === 'planner' ? 'p' : 's'}/${x.token}`}>{x.title || 'Your dates'}</a>
            <span className="muted small">{x.kind === 'planner' ? 'Your planner page' : 'Your secret dates'}{x.label ? ` · ${x.label}` : ''}</span>
            <button type="button" className="linkish small" aria-label={`Forget ${x.title || 'this'} on this phone`} onClick={() => { forget(x.token); setList(read()); }}>Forget</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
