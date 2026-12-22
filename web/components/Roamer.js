'use client';
// Mallow wandering the "A month with Mallow" card: hops from spot to spot, turns to face where
// he's going, and pulls a happy face when he lands. Pauses off-screen; sits still for reduced motion.
import { useEffect, useRef, useState } from 'react';
import Mascot from './Mascot';

const SPOTS = [0, 25, 50, 75, 100]; // % across his strip (he always stays fully inside it)
const LANDING = ['cheer', 'love', 'wow', 'cheer', 'idle', 'five'];

export default function Roamer({ theme = 'valentines' }) {
  const box = useRef(null);
  const [x, setX] = useState(52);
  const [left, setLeft] = useState(false);
  const [hopping, setHopping] = useState(false);
  const [mood, setMood] = useState('cheer');

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let visible = true, cur = 52, t1, t2;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.2 });
    if (box.current) io.observe(box.current);
    const step = () => {
      if (visible && !document.hidden) {
        const options = SPOTS.filter((s) => Math.abs(s - cur) >= 18);
        const next = options[Math.floor(Math.random() * options.length)];
        setLeft(next < cur); setHopping(true); setMood('cheer'); setX(next); cur = next;
        t2 = setTimeout(() => { setHopping(false); setMood(LANDING[Math.floor(Math.random() * LANDING.length)]); }, 1300);
      }
      t1 = setTimeout(step, 2600 + Math.random() * 1600);
    };
    t1 = setTimeout(step, 1200);
    return () => { clearTimeout(t1); clearTimeout(t2); io.disconnect(); };
  }, []);

  return (
    <div className="roam" ref={box} aria-hidden="true">
      <div className="roamer" style={{ left: `calc(${x / 100} * (100% - 70px))` }}>
        <div className={`roamer-face${left ? ' flip' : ''}${hopping ? ' hop' : ''}`}><Mascot theme={theme} mood={mood} label="" /></div>
        <span className="roamer-shadow" />
      </div>
    </div>
  );
}
