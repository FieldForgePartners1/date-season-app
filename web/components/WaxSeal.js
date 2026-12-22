// A wax seal pressed with the Mallow mark (the favicon's marshmallow face). Pure SVG: an uneven poured
// edge, a raised rim, the mark pressed in (shadow top-left, light bottom-right) and a soft shine.
// Used on the homepage envelope; ids are prefixed so two seals on one page don't clash.
export default function WaxSeal({ size = 64, id = 'wax' }) {
  const g = (n) => `${id}-${n}`;
  // The favicon's marshmallow, scaled into the 100x100 seal and centred.
  const mallow = 'M48 18c18 0 24 18 24 36 0 20-11 30-24 30S24 74 24 54c0-18 6-36 24-36z';
  const mark = 'translate(50 50) scale(.7) translate(-48 -51)';
  return (
    <svg className="wax-seal" width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={g('body')} cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="#C2385F" />
          <stop offset=".55" stopColor="#8E1C3D" />
          <stop offset="1" stopColor="#5E0F28" />
        </radialGradient>
        <radialGradient id={g('well')} cx="60%" cy="65%" r="70%">
          <stop offset="0" stopColor="#A42549" />
          <stop offset="1" stopColor="#7A1734" />
        </radialGradient>
        <filter id={g('pour')} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="1" seed="4" />
          <feDisplacementMap in="SourceGraphic" scale="9" />
        </filter>
        <filter id={g('soft')}><feGaussianBlur stdDeviation="1.6" /></filter>
        <filter id={g('drop')} x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="2.5" stdDeviation="2.2" floodColor="#2B1A22" floodOpacity=".45" />
        </filter>
      </defs>
      <g filter={`url(#${g('drop')})`}>
        <circle cx="50" cy="50" r="44" fill={`url(#${g('body')})`} filter={`url(#${g('pour')})`} />
      </g>
      {/* the pressed well, with a raised rim catching light on its lower right */}
      <circle cx="50" cy="50" r="31" fill={`url(#${g('well')})`} />
      <circle cx="50" cy="50" r="31.5" fill="none" stroke="#4A0B1F" strokeOpacity=".55" strokeWidth="2.2" transform="translate(-.8 -.8)" />
      <circle cx="50" cy="50" r="31.5" fill="none" stroke="#F3A6BD" strokeOpacity=".35" strokeWidth="1.4" transform="translate(.9 .9)" />
      {/* the mark: pressed in, so shadow up-left and light down-right */}
      <path d={mallow} transform={`translate(-1.3 -1.3) ${mark}`} fill="#3A0816" opacity=".85" />
      <path d={mallow} transform={`translate(1.2 1.2) ${mark}`} fill="#FFC6D5" opacity=".6" />
      <path d={mallow} transform={mark} fill="#8E1C3D" />
      <g transform={mark} fill="#4A0B1F" opacity=".85">
        <circle cx="40" cy="48" r="3.6" />
        <circle cx="56" cy="48" r="3.6" />
        <path d="M41 59c4 4 10 4 14 0" stroke="#4A0B1F" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      </g>
      {/* shine */}
      <ellipse cx="33" cy="27" rx="11" ry="5.5" transform="rotate(-30 33 27)" fill="#fff" opacity=".28" filter={`url(#${g('soft')})`} />
    </svg>
  );
}
