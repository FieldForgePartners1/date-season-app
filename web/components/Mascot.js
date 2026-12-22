'use client';
// One mascot, a costume per theme. It breathes, blinks, follows the pointer with its eyes,
// has a small habit per theme, and shows a face per mood:
//   idle | cheer | five | oops | wow | think | love   (plus a random reaction when tapped, if interactive)
// Movement is CSS, so prefers-reduced-motion (globals.css) stills it; faces still change.
import { useEffect, useRef, useState } from 'react';

const COSTUMES = {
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
};

// Moods with their own gaze (pointer tracking is ignored then).
const GAZE = { think: { x: 2, y: -2.6 }, oops: { x: -2.2, y: 1.8 } };
const ANIM = { idle: 'idle', cheer: 'cheer', five: 'five', oops: 'oops', wow: 'wow', think: 'think', love: 'cheer', giggle: 'giggle' };
const TAPS = ['giggle', 'wow', 'love'];

const heartAt = (x, y, fill) => <path key={x} d={`M${x} ${y + 4}c-5-3-6-8-2.6-8.4 1.4-.2 2.2.8 2.6 1.8.4-1 1.2-2 2.6-1.8 3.4.4 2.4 5.4-2.6 8.4z`} fill={fill} />;
const arc = (x, y, stroke) => <path key={x} d={`M${x - 5} ${y + 1}q5-6 10 0`} stroke={stroke} strokeWidth="2.6" fill="none" strokeLinecap="round" />;

export default function Mascot({ theme = 'valentines', palette, mood = 'idle', label = 'Mascot', interactive = false }) {
  const c = palette ?? { ink: '#2B1A22', accent: '#D9466F', soft: '#FFD9E0', bg: '#fff' };
  const ref = useRef(null);
  const timers = useRef([]);
  const lastMove = useRef(0);
  const [blink, setBlink] = useState(false);
  const [look, setLook] = useState({ x: 0, y: 0 });
  const [tap, setTap] = useState(null);
  const face = tap ?? mood;

  const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.current.push(id); return id; };

  // Blink every 2.5-6 s, sometimes twice.
  useEffect(() => {
    let alive = true;
    const once = (then) => { setBlink(true); later(() => { setBlink(false); then?.(); }, 120); };
    const loop = () => later(() => {
      if (!alive) return;
      once(() => (Math.random() < 0.25 ? later(() => once(loop), 160) : loop()));
    }, 2500 + Math.random() * 3500);
    loop();
    return () => { alive = false; timers.current.forEach(clearTimeout); timers.current = []; };
  }, []);

  // Eyes follow the pointer; with no pointer (phones), glance around now and then.
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0; let ev = null;
    const onMove = (e) => {
      ev = e; lastMove.current = Date.now();
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const r = ref.current?.getBoundingClientRect();
        if (!r) return;
        const dx = ev.clientX - (r.left + r.width / 2); const dy = ev.clientY - (r.top + r.height * 0.45);
        const d = Math.hypot(dx, dy) || 1; const k = Math.min(1, d / 260);
        setLook({ x: (dx / d) * 3.4 * k, y: (dy / d) * 2.8 * k });
      });
    };
    const wander = setInterval(() => {
      if (Date.now() - lastMove.current < 4000) return;
      setLook(Math.random() < 0.4 ? { x: 0, y: 0 } : { x: (Math.random() - 0.5) * 5, y: (Math.random() - 0.5) * 3.5 });
    }, 2600);
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => { window.removeEventListener('pointermove', onMove); cancelAnimationFrame(raf); clearInterval(wander); };
  }, []);

  const onTap = () => {
    if (!interactive) return;
    setTap(TAPS[Math.floor(Math.random() * TAPS.length)]);
    later(() => setTap(null), 1300);
  };

  const costume = COSTUMES[theme] ?? (() => null);
  const masked = theme === 'jester';
  const eyeInk = masked ? '#fff' : c.ink;
  const gaze = GAZE[face] ?? look;
  const happy = face === 'cheer' || face === 'giggle';
  const blush = happy || face === 'love' ? 0.5 : 0.25;
  const r = face === 'wow' ? 6.4 : masked ? 3.4 : 5;
  const eyeY = masked ? 49 : 52;

  const openEye = (x) => (
    <g key={x}>
      <circle cx={x} cy={eyeY} r={r} fill={eyeInk} />
      {!masked && <circle cx={x + 1.5} cy={eyeY - 1.5} r="1.6" fill="#fff" />}
    </g>
  );
  const tracked = (xs) => (
    <g className={`eyes ${blink ? 'shut' : ''}`}>
      <g className="pupils" style={{ transform: `translate(${gaze.x}px, ${gaze.y}px)` }}>{xs.map(openEye)}</g>
    </g>
  );
  const eyes = face === 'love' ? <>{heartAt(38, eyeY - 2, c.accent)}{heartAt(58, eyeY - 2, c.accent)}</>
    : happy ? <>{arc(38, eyeY, eyeInk)}{arc(58, eyeY, eyeInk)}</>
    : face === 'five' ? <>{tracked([38])}{arc(58, eyeY, eyeInk)}</>
    : tracked([38, 58]);

  const brows = masked ? null
    : face === 'oops' ? <path d="M32 45l9-4M64 45l-9-4" stroke={c.ink} strokeWidth="2.2" strokeLinecap="round" />
    : face === 'think' ? <path d="M54 41.5q4.5-3 9 0" stroke={c.ink} strokeWidth="2.2" fill="none" strokeLinecap="round" />
    : face === 'wow' ? <path d="M32 42q5-4 10 0M54 42q5-4 10 0" stroke={c.ink} strokeWidth="2.2" fill="none" strokeLinecap="round" />
    : null;

  const mouth = happy || face === 'five' || face === 'love'
    ? <g><path d="M40 63c2 9.5 14 9.5 16 0z" fill={c.ink} /><ellipse cx="48" cy="68.6" rx="3.6" ry="1.8" fill={c.accent} /></g>
    : face === 'oops' ? <path d="M41 68q2.3-2.6 4.6 0t4.6 0t4.6 0" stroke={c.ink} strokeWidth="2.4" fill="none" strokeLinecap="round" />
    : face === 'wow' ? <ellipse className="o-mouth" cx="48" cy="67" rx="3.4" ry="4.4" fill={c.ink} />
    : face === 'think' ? <path d="M46 66.5q4.5-2 9 0" stroke={c.ink} strokeWidth="2.4" fill="none" strokeLinecap="round" />
    : <path d="M41 64c4 5 10 5 14 0" stroke={c.ink} strokeWidth="2.5" fill="none" strokeLinecap="round" />;

  return (
    <svg ref={ref} className={`mascot ${ANIM[face] ?? 'idle'} t-${theme}${interactive ? ' tappable' : ''}`} viewBox="0 0 96 112"
      role="img" aria-label={label} onClick={onTap} overflow="visible">
      <ellipse className="shadow" cx="48" cy="108" rx="24" ry="3.5" fill="#0002" />
      <g className="rig">
        <path className="arm-l" d="M24 70c-8 2-12 8-10 14" stroke={c.ink} strokeWidth="3.5" fill="none" strokeLinecap="round" />
        <path className="arm-r" d="M72 70c8 2 12 8 10 14" stroke={c.ink} strokeWidth="3.5" fill="none" strokeLinecap="round" />
        <path d="M48 22c22 0 30 22 30 44 0 24-14 38-30 38S18 90 18 66c0-22 8-44 30-44z" fill="#fff" stroke={c.ink} strokeWidth="2.5" />
        <ellipse cx="38" cy="104" rx="7" ry="4" fill={c.ink} /><ellipse cx="58" cy="104" rx="7" ry="4" fill={c.ink} />
        {masked && costume(c)}
        {eyes}
        {brows}
        <circle cx="31" cy="62" r="5" fill={c.accent} opacity={blush} style={{ transition: 'opacity .2s' }} />
        <circle cx="65" cy="62" r="5" fill={c.accent} opacity={blush} style={{ transition: 'opacity .2s' }} />
        {mouth}
        {face === 'oops' && <path className="sweat" d="M72 38c2 3 3 5 3 6.5a3 3 0 0 1-6 0c0-1.5 1-3.5 3-6.5z" fill="#9CCBEF" stroke={c.ink} strokeWidth="1" />}
        {!masked && costume(c)}
      </g>
    </svg>
  );
}
