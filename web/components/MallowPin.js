// A little still Mallow for the bottom right corner of a photo. Decoration only, so screen readers skip it.
// Same tinted tile and happy face as the badges on the home page pictures (Moments).
// The parent needs position: relative. Unlike Mascot it has no timers, so a page can show dozens.
import { THEMES } from '../../engine/src/themes.js';
import { COSTUMES } from './costumes';

const INK = '#2B1A22';
const LOOKS = {
  ...Object.fromEntries(Object.entries(THEMES).map(([id, t]) => [id, t.palette])),
  scarf: { ink: INK, accent: '#D9466F', tile: '#B3344F' },
  explorer: { ink: INK, accent: '#D9466F', tile: '#7D8F3A' },
  party: { ink: INK, accent: '#D9466F', tile: '#2F8F9D' },
  sunny: { ink: INK, accent: '#D9466F', tile: '#E08A1E' },
};
// The cupid is kept for Valentine plans: photos can also be of friends and family.
const ANYONE = Object.keys(LOOKS).filter((k) => k !== 'valentines');

// The plan's own costume comes first, then the rest take turns. i = the photo's place, oldest first.
export function costumeFor(i, theme) {
  const pool = LOOKS[theme] ? [theme, ...ANYONE.filter((k) => k !== theme)] : ANYONE;
  return pool[i % pool.length];
}

export default function MallowPin({ costume = 'scarf' }) {
  const c = LOOKS[costume] ?? LOOKS.scarf;
  const masked = costume === 'jester';
  const wear = COSTUMES[costume]?.(c);
  const eye = masked ? '#fff' : c.ink;
  const y = masked ? 49 : 52;
  return (
    <svg className="mallow-pin" viewBox="-20 -14 136 136" aria-hidden="true" style={{ '--pin': c.tile ?? c.accent }}>
      <g stroke={c.ink} strokeWidth="3.5" fill="none" strokeLinecap="round"><path d="M24 70c-8 2-12 8-10 14M72 70c8 2 12 8 10 14" /></g>
      <path d="M48 22c22 0 30 22 30 44 0 24-14 38-30 38S18 90 18 66c0-22 8-44 30-44z" fill="#fff" stroke={c.ink} strokeWidth="3" />
      <g fill={c.ink}><ellipse cx="38" cy="104" rx="7" ry="4" /><ellipse cx="58" cy="104" rx="7" ry="4" /></g>
      {masked && wear}
      <path d={`M33 ${y + 1}q5-6 10 0M53 ${y + 1}q5-6 10 0`} stroke={eye} strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M40 63c2 9.5 14 9.5 16 0z" fill={c.ink} />
      <g fill={c.accent} opacity=".5"><circle cx="31" cy="62" r="5" /><circle cx="65" cy="62" r="5" /></g>
      {!masked && wear}
    </svg>
  );
}
