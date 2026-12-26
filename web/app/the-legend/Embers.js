// Embers drifting up from a painted fire, eyelids for a painted Mallow, and a glow. Drawn in the picture's own
// coordinates (1024 x 576) and cropped the same way the picture is, so they stay in place at every size.
// Placement is fixed, not random, so the server and the browser draw the same thing. Movement is CSS only.
import Lids from './Lids';

const SPARKS = Array.from({ length: 16 }, (_, i) => ({ dx: ((i * 37) % 70) - 35, r: 1.1 + ((i * 7) % 5) * 0.32, drift: ((i * 53) % 90) - 55, wait: -((i * 1.37) % 9), secs: 8 + ((i * 5) % 7) }));

export default function Embers({ x, y, blink = [], glow }) {
  return (
    <svg className="lg-embers" viewBox="0 0 1024 576" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
      {glow && (
        <>
          <defs><radialGradient id="lg-glow"><stop offset="0" stopColor="#FFD98A" stopOpacity=".6" /><stop offset="1" stopColor="#FFB74D" stopOpacity="0" /></radialGradient></defs>
          <circle className="lg-glow" cx={glow[0]} cy={glow[1]} r="190" fill="url(#lg-glow)" />
        </>
      )}
      {SPARKS.map((s, i) => <circle key={i} className="lg-spark" cx={x + s.dx} cy={y} r={s.r} style={{ '--drift': `${s.drift}px`, animationDelay: `${s.wait}s`, animationDuration: `${s.secs}s` }} />)}
      <Lids eyes={blink} />
    </svg>
  );
}
