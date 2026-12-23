'use client';
// Counts homepage visits and which link people take. No cookies: a random id that lasts as long as the tab.
import { useEffect } from 'react';

const ID = 'mallow:visit';
const TEAM = 'mallow:team';

export function count(event) {
  try {
    if (localStorage.getItem(TEAM)) return; // the team's own visits don't count
    const visit = sessionStorage.getItem(ID);
    if (visit) navigator.sendBeacon('/api/visit', JSON.stringify({ event, visit }));
  } catch { /* storage blocked: not counted */ }
}

// On the homepage: count the visit once, then any click on something marked data-track.
export default function VisitCounter() {
  useEffect(() => {
    try {
      if (!sessionStorage.getItem(ID)) { sessionStorage.setItem(ID, crypto.randomUUID()); count('view'); }
    } catch { /* storage blocked: not counted */ }
    const click = (e) => { const t = e.target.closest?.('[data-track]'); if (t) count(t.dataset.track); };
    document.addEventListener('click', click);
    return () => document.removeEventListener('click', click);
  }, []);
  return null;
}

// On the team page: this browser belongs to the team, so leave it out from now on.
export function TeamBrowser() {
  useEffect(() => { try { localStorage.setItem(TEAM, '1'); } catch { /* ignore */ } }, []);
  return null;
}
