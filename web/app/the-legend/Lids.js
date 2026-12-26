// Closed eyes for a painted Mallow, shown for a blink. Each eye is [x, y, radius, color of the skin around it].
export default function Lids({ eyes }) {
  return eyes.map(([x, y, r, skin]) => (
    <g key={x} className="lg-lid">
      <ellipse cx={x} cy={y} rx={r} ry={r * 1.12} fill={skin} />
      <path d={`M${x - r * 0.8} ${y}q${r * 0.8} ${r * 0.8} ${r * 1.6} 0`} fill="none" stroke="#33211d" strokeWidth={r * 0.2} strokeLinecap="round" />
    </g>
  ));
}
