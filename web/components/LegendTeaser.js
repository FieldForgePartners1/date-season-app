import Link from 'next/link';

// The start of The Legend of Mallow, on the home page and Pick a spot, with the way in to the whole story (/the-legend).
// The two story lines are taken word for word from that page, so the site only ever tells one origin.
export default function LegendTeaser({ style }) {
  return (
    <section className="legend" aria-labelledby="lg-h" style={style}>
      <div>
        <p className="eyebrow" style={{ margin: 0 }}>Every legend begins somewhere.</p>
        <h2 id="lg-h">The Legend of <em>Mallow.</em></h2>
        <p>They say Mallow was born from a marshmallow nobody ate.</p>
        <p>One Christmas Eve, a woman followed a trail of handwritten clues through town.</p>
        <Link className="legend-cta" href="/the-legend" data-track="legend">Read the legend <span className="arrow" aria-hidden="true">→</span></Link>
      </div>
      <img className="legend-pic" src="/the-legend/born.webp" srcSet="/the-legend/born-640.webp 640w, /the-legend/born.webp 1024w" sizes="(min-width: 860px) 640px, 100vw"
        alt="A little marshmallow standing on two new feet beside a campfire, golden embers rising around it into the stars" width="1024" height="576" loading="lazy" decoding="async" />
    </section>
  );
}
