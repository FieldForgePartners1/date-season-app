// What Mallow can wear. Plain drawing code, so both the moving Mascot and the still MallowPin can use it.
export const COSTUMES = {
  valentines: (c) => (
    <g>
      <path className="wing wing-l" d="M14 58c-12-10-12-26 2-26 6 0 10 6 12 12-6 2-10 8-14 14z" fill="#fff" stroke={c.ink} strokeWidth="2" opacity=".95" />
      <path className="wing wing-r" d="M82 58c12-10 12-26-2-26-6 0-10 6-12 12 6 2 10 8 14 14z" fill="#fff" stroke={c.ink} strokeWidth="2" opacity=".95" />
      <g className="bow">
        <line x1="72" y1="92" x2="94" y2="62" stroke={c.ink} strokeWidth="2.5" />
        <path d="M94 56c-3-4-9-1-6 4l6 6 6-6c3-5-3-8-6-4z" fill={c.accent} />
      </g>
    </g>
  ),
  snow: (c) => (
    <g>
      <path d="M22 30a8 8 0 1 1 0 .1M74 30a8 8 0 1 1 0 .1" fill={c.accent} />
      <path d="M22 26c4-18 48-18 52 0" fill="none" stroke={c.ink} strokeWidth="3" />
      <path d="M24 74c14 8 34 8 48 0v8c-14 8-34 8-48 0z" fill={c.accent} />
      <path className="scarf-tail" d="M62 80l6 30 10-2-6-30z" fill={c.accent} stroke={c.ink} strokeWidth="1.5" />
    </g>
  ),
  leprechaun: (c) => (
    <g>
      <g className="hat">
        <ellipse cx="48" cy="24" rx="30" ry="6" fill={c.accent} stroke={c.ink} strokeWidth="2" />
        <path d="M30 24l4-22h28l4 22z" fill={c.accent} stroke={c.ink} strokeWidth="2" />
        <rect x="31" y="15" width="34" height="6" fill={c.ink} />
        <rect x="43" y="14" width="10" height="8" fill="none" stroke={c.soft} strokeWidth="2.5" />
      </g>
      <circle className="coin" cx="84" cy="96" r="7" fill={c.soft} stroke={c.ink} strokeWidth="1.5" />
    </g>
  ),
  jester: (c) => (
    <g>
      <path d="M26 30c-6-18-20-20-24-12 10 0 14 6 18 16zM70 30c6-18 20-20 24-12-10 0-14 6-18 16zM38 26c0-20 20-20 20 0z" fill={c.accent} stroke={c.ink} strokeWidth="2" />
      <g className="bells"><circle cx="4" cy="18" r="4" fill={c.soft} /><circle cx="92" cy="18" r="4" fill={c.soft} /><circle cx="48" cy="8" r="4" fill={c.soft} /></g>
      <path d="M28 46c6-6 14-6 20 0 6-6 14-6 20 0-6 10-14 10-20 4-6 6-14 6-20-4z" fill={c.ink} opacity=".9" />
    </g>
  ),
  // The rest are not plan themes: they are only worn by the little Mallow on photos (MallowPin).
  scarf: (c) => (
    <g>
      <path d="M21 72c14 9 40 9 54 0v10c-14 9-40 9-54 0z" fill="#B3344F" stroke={c.ink} strokeWidth="1.5" />
      <path d="M60 82l5 24 11-3-6-24z" fill="#B3344F" stroke={c.ink} strokeWidth="1.5" />
    </g>
  ),
  explorer: (c) => (
    <g>
      <path d="M20 78L62 101" stroke="#8A5A2B" strokeWidth="4" />
      <path d="M28 27c2-24 38-24 40 0z" fill="#C99A54" stroke={c.ink} strokeWidth="2" />
      <ellipse cx="48" cy="28" rx="33" ry="6" fill="#C99A54" stroke={c.ink} strokeWidth="2" />
    </g>
  ),
  party: (c) => (
    <g>
      <path d="M30 29L48-6l18 35c-10 5-26 5-36 0z" fill="#2F8F9D" stroke={c.ink} strokeWidth="2" />
      <path d="M41 9l15 6M35 20l28 5" stroke="#FFD166" strokeWidth="4" />
      <circle cx="48" cy="-5" r="6" fill="#FFD166" stroke={c.ink} strokeWidth="1.5" />
    </g>
  ),
  sunny: (c) => (
    <g>
      <path d="M20 47l8 2M76 47l-8 2M45 50q3-3 6 0" stroke={c.ink} strokeWidth="3" fill="none" />
      <rect x="27" y="44" width="19" height="14" rx="6" fill="#F28C38" stroke={c.ink} strokeWidth="2.5" />
      <rect x="50" y="44" width="19" height="14" rx="6" fill="#F28C38" stroke={c.ink} strokeWidth="2.5" />
    </g>
  ),
};
