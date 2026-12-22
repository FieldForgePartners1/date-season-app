'use client';
// Little scenes in the "A month with Mallow" card, on a loop:
//   wander: Mallow hops from spot to spot;
//   hug:    a friend hops in from the edge, they lean in for a hug, the friend waves and leaves;
//   peek:   Mallow leaps to the top of the card, slips behind it so only the eyes peek over the
//           edge, climbs up on top, then floats down under an umbrella, nice and slow.
// Pauses off-screen; sits still for reduced motion. Decorative, hidden from screen readers.
import { useEffect, useRef, useState } from 'react';
import Mascot from './Mascot';

const W = 70, H = 82; // the figure's size in px
const FRIEND = { ink: '#1F2A37', accent: '#3B82C4', soft: '#DCEBFA', bg: '#fff' };
const sleep = (ms, alive) => new Promise((res, rej) => setTimeout(() => (alive.current ? res() : rej(new Error('stop'))), ms));

export default function Roamer({ theme = 'valentines' }) {
  const strip = useRef(null);
  const alive = useRef(true);
  const visible = useRef(true);
  const [m, setM] = useState({ x: 50, y: 0, ms: 0, ease: 'ease', flip: false, hop: false, mood: 'cheer', behind: false, umbrella: false, lean: 0, fade: false, edge: 0 });
  const [f, setF] = useState({ x: 100, on: false, ms: 0, flip: true, hop: false, mood: 'cheer', lean: 0 });
  const [heart, setHeart] = useState(0); // >0 while a hug's heart is floating up

  useEffect(() => {
    alive.current = true;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const io = new IntersectionObserver(([e]) => { visible.current = e.isIntersecting; }, { threshold: 0.2 });
    if (strip.current) io.observe(strip.current);
    let cur = 50;
    const M = (p) => setM((s) => ({ ...s, ...p }));
    const F = (p) => setF((s) => ({ ...s, ...p }));
    const wait = async (ms) => { await sleep(ms, alive); while (!visible.current || document.hidden) await sleep(500, alive); };
    // Distances from Mallow's floor to the card's top edge.
    const measure = () => {
      const s = strip.current?.getBoundingClientRect(); const c = strip.current?.closest('.with-mallow')?.getBoundingClientRect();
      return s && c ? s.bottom - 6 - c.top : 200;
    };
    const hopTo = async (x, mood = 'cheer') => {
      M({ flip: x < cur, hop: true, mood, x, ms: 1150, ease: 'cubic-bezier(.45,.05,.4,1)' }); cur = x;
      await wait(1250); M({ hop: false });
    };
    const wander = async () => {
      for (let i = 0; i < 2; i++) {
        const options = [0, 25, 50, 75, 100].filter((s) => Math.abs(s - cur) >= 25);
        await hopTo(options[Math.floor(Math.random() * options.length)]);
        M({ mood: ['love', 'wow', 'five', 'idle'][Math.floor(Math.random() * 4)] }); await wait(1600);
      }
    };
    const hug = async () => {
      await hopTo(cur > 60 ? 15 : cur < 10 ? 20 : cur);
      M({ flip: false, mood: 'wow' });
      F({ x: 100, on: true, flip: true, ms: 0, mood: 'cheer' }); await wait(60);
      const meet = Math.min(100, cur + 34);
      F({ x: meet, hop: true, ms: 1300 }); await wait(1400); F({ hop: false });
      M({ mood: 'love', lean: 1 }); F({ mood: 'love', lean: 1 }); setHeart((h) => h + 1); setTimeout(() => alive.current && setHeart(0), 1700);
      await wait(1700);
      M({ lean: 0, mood: 'cheer' }); F({ lean: 0, mood: 'five', flip: false }); await wait(700);
      F({ x: 100, hop: true, ms: 1200 }); await wait(900); F({ on: false }); await wait(500); F({ hop: false });
      M({ mood: 'love' }); await wait(1200);
    };
    const peek = async () => {
      const top = measure();
      await hopTo(cur < 20 || cur > 80 ? 50 : cur, 'wow');
      // leap up the inside of the card and vanish over the top
      M({ y: top - H + 6, ms: 520, ease: 'cubic-bezier(.2,.9,.3,1)', mood: 'cheer', hop: false }); await wait(560);
      M({ fade: true, ms: 0 }); await wait(120);
      // now behind the card: only the eyes come up over the edge
      M({ behind: true, edge: top, y: top - H, fade: false }); await wait(80);
      M({ y: top - H + 46, ms: 600, ease: 'ease-out', mood: 'idle' }); await wait(900);
      M({ flip: true }); await wait(800); M({ flip: false }); await wait(800); M({ mood: 'wow' }); await wait(500);
      // climb out on top, then open the umbrella and float down
      M({ y: top + 2, ms: 450, ease: 'ease-out', mood: 'cheer' }); await wait(520);
      M({ behind: false }); await wait(350);
      M({ umbrella: true, mood: 'love' }); await wait(500);
      M({ y: 0, ms: 4200, ease: 'cubic-bezier(.35,0,.5,1)' }); await wait(4300);
      M({ umbrella: false, mood: 'five', hop: true }); await wait(1300); M({ hop: false, mood: 'cheer' }); await wait(1000);
    };
    (async () => {
      try {
        await wait(1200);
        for (;;) { await wander(); await hug(); await wander(); await peek(); }
      } catch { /* unmounted */ }
    })();
    return () => { alive.current = false; io.disconnect(); };
  }, []);

  const leftOf = (x) => `calc(${x / 100} * (100% - ${W}px))`;
  return (
    <div className="roam" ref={strip} aria-hidden="true">
      <div className={`roamer${m.behind ? ' behind' : ''}${m.umbrella ? ' floating' : ''}`}
        style={{ left: leftOf(m.x), transform: `translateY(${-m.y}px)`, opacity: m.fade ? 0 : 1,
          // Behind the card: cut away everything below its top edge, so only the eyes show over the rim.
          clipPath: m.behind ? `inset(-60px -60px ${Math.max(0, m.edge - m.y)}px -60px)` : 'none',
          transition: `left ${m.ms ? 1150 : 0}ms cubic-bezier(.45,.05,.4,1), transform ${m.ms}ms ${m.ease}, clip-path ${m.ms}ms ${m.ease}, opacity .12s` }}>
        {m.umbrella && <svg className="umbrella" viewBox="0 0 80 70" aria-hidden="true">
          <path d="M4 34C8 12 24 2 40 2s32 10 36 32c-5-4-10-4-14 0-4-4-10-4-14 0-4-4-10-4-14 0-4-4-10-4-14 0-4-4-9-4-12 0z" fill="#D9466F" stroke="#2B1A22" strokeWidth="2" />
          <path d="M40 2v62a5 5 0 0 1-10 0" fill="none" stroke="#2B1A22" strokeWidth="2.5" strokeLinecap="round" />
        </svg>}
        <div className={`roamer-face${m.flip ? ' flip' : ''}${m.hop ? ' hop' : ''}`} style={{ rotate: m.lean ? '9deg' : '0deg', translate: m.lean ? '8px 0' : '0 0' }}>
          <Mascot theme={theme} mood={m.mood} label="" />
        </div>
        {!m.behind && !m.umbrella && m.y === 0 && <span className="roamer-shadow" />}
      </div>
      <div className="roamer friend" style={{ left: leftOf(f.x), opacity: f.on ? 1 : 0, transition: `left ${f.ms}ms cubic-bezier(.45,.05,.4,1), opacity .45s` }}>
        <div className={`roamer-face${f.flip ? ' flip' : ''}${f.hop ? ' hop' : ''}`} style={{ rotate: f.lean ? '-9deg' : '0deg', translate: f.lean ? '-8px 0' : '0 0' }}>
          <Mascot theme="snow" palette={FRIEND} mood={f.mood} label="" />
        </div>
        {heart > 0 && <svg key={heart} className="roam-heart" viewBox="0 0 24 22" aria-hidden="true"><path d="M12 21C5 15.5 1 11.6 1 7a5.5 5.5 0 0 1 11-1.6A5.5 5.5 0 0 1 23 7c0 4.6-4 8.5-11 14z" fill="#D9466F" /></svg>}
        <span className="roamer-shadow" />
      </div>
    </div>
  );
}
