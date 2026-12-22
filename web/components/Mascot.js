'use client';
// One mascot, a costume per theme. mood: idle | cheer | oops | five
const COSTUMES = {
  valentines: (c) => (
    <g>
      <path d="M14 58c-12-10-12-26 2-26 6 0 10 6 12 12-6 2-10 8-14 14z" fill="#fff" stroke={c.ink} strokeWidth="2" opacity=".95" />
      <path d="M82 58c12-10 12-26-2-26-6 0-10 6-12 12 6 2 10 8 14 14z" fill="#fff" stroke={c.ink} strokeWidth="2" opacity=".95" />
      <line x1="72" y1="92" x2="94" y2="62" stroke={c.ink} strokeWidth="2.5" />
      <path d="M94 56c-3-4-9-1-6 4l6 6 6-6c3-5-3-8-6-4z" fill={c.accent} />
    </g>
  ),
  snow: (c) => (
    <g>
      <path d="M22 30a8 8 0 1 1 0 .1M74 30a8 8 0 1 1 0 .1" fill={c.accent} />
      <path d="M22 26c4-18 48-18 52 0" fill="none" stroke={c.ink} strokeWidth="3" />
      <path d="M24 74c14 8 34 8 48 0v8c-14 8-34 8-48 0z" fill={c.accent} />
      <path d="M62 80l6 30 10-2-6-30z" fill={c.accent} stroke={c.ink} strokeWidth="1.5" />
    </g>
  ),
  leprechaun: (c) => (
    <g>
      <ellipse cx="48" cy="24" rx="30" ry="6" fill={c.accent} stroke={c.ink} strokeWidth="2" />
      <path d="M30 24l4-22h28l4 22z" fill={c.accent} stroke={c.ink} strokeWidth="2" />
      <rect x="31" y="15" width="34" height="6" fill={c.ink} />
      <rect x="43" y="14" width="10" height="8" fill="none" stroke={c.soft} strokeWidth="2.5" />
      <circle cx="84" cy="96" r="7" fill={c.soft} stroke={c.ink} strokeWidth="1.5" />
    </g>
  ),
  jester: (c) => (
    <g>
      <path d="M26 30c-6-18-20-20-24-12 10 0 14 6 18 16zM70 30c6-18 20-20 24-12-10 0-14 6-18 16zM38 26c0-20 20-20 20 0z" fill={c.accent} stroke={c.ink} strokeWidth="2" />
      <circle cx="4" cy="18" r="4" fill={c.soft} /><circle cx="92" cy="18" r="4" fill={c.soft} /><circle cx="48" cy="8" r="4" fill={c.soft} />
      <path d="M28 46c6-6 14-6 20 0 6-6 14-6 20 0-6 10-14 10-20 4-6 6-14 6-20-4z" fill={c.ink} opacity=".85" />
    </g>
  ),
};

export default function Mascot({ theme = 'valentines', palette, mood = 'idle', label = 'Mascot' }) {
  const c = palette ?? { ink: '#2B1A22', accent: '#D9466F', soft: '#FFD9E0', bg: '#fff' };
  const costume = COSTUMES[theme] ?? (() => null);
  const masked = theme === 'jester';
  return (
    <svg className={`mascot ${mood}`} viewBox="0 0 96 112" role="img" aria-label={label}>
      <ellipse cx="48" cy="108" rx="24" ry="3.5" fill="#0002" />
      <path className="arm-l" d="M24 70c-8 2-12 8-10 14" stroke={c.ink} strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <path className="arm-r" d="M72 70c8 2 12 8 10 14" stroke={c.ink} strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <path d="M48 22c22 0 30 22 30 44 0 24-14 38-30 38S18 90 18 66c0-22 8-44 30-44z" fill="#fff" stroke={c.ink} strokeWidth="2.5" />
      <ellipse cx="38" cy="104" rx="7" ry="4" fill={c.ink} /><ellipse cx="58" cy="104" rx="7" ry="4" fill={c.ink} />
      {!masked && <><circle cx="38" cy="52" r="5" fill={c.ink} /><circle cx="58" cy="52" r="5" fill={c.ink} />
        <circle cx="39.5" cy="50.5" r="1.6" fill="#fff" /><circle cx="59.5" cy="50.5" r="1.6" fill="#fff" /></>}
      {masked && <><circle cx="38" cy="49" r="3" fill="#fff" /><circle cx="58" cy="49" r="3" fill="#fff" /></>}
      <circle cx="31" cy="62" r="5" fill={c.accent} opacity=".25" /><circle cx="65" cy="62" r="5" fill={c.accent} opacity=".25" />
      <path d={mood === 'oops' ? 'M42 68c4-3 8-3 12 0' : 'M41 64c4 5 10 5 14 0'} stroke={c.ink} strokeWidth="2.5" fill="none" strokeLinecap="round" />
      {costume(c)}
    </svg>
  );
}
