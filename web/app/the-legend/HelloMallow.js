'use client';
// Mallow's portrait. Tap it and Mallow hops and says something; the lines are the brand's own.
import { useState } from 'react';
import Lids from './Lids';

const LINES = ['Oh! Hello.', 'Bring someone along.', 'Stay curious.', 'A little Mallow goes a long way.'];
const EYES = [[323, 352, 31, '#eee9dd'], [463, 357, 35, '#ddd5ca']];

export default function HelloMallow({ children }) {
  const [n, setN] = useState(0);
  return (
    <div className="lg-hello">
      <button type="button" onClick={() => setN(n + 1)} aria-label="Say hello to Mallow">
        <span key={n} className="lg-body" data-hop={n > 0 || undefined}>
          {children}
          <svg viewBox="0 0 818 1024" aria-hidden="true"><Lids eyes={EYES} /></svg>
        </span>
      </button>
      <p className="lg-says serif" role="status">{n > 0 && <span key={n}>{LINES[(n - 1) % LINES.length]}</span>}</p>
    </div>
  );
}
