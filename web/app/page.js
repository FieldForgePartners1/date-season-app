import Link from 'next/link';
import Mascot from '../components/Mascot';

const STEPS = [
  ['Tell us your nights', 'Which evenings you are both free, how far you will drive, what you love and what you will spend on.'],
  ['We plan from real places', 'Every stop is open that night, well reviewed and close to the next. One longer day trip a month at most.'],
  ['Each date arrives as a riddle', 'The clue opens at 7am on the day. Solve it to see where you are going. Easy, cryptic or properly hard.'],
];

export default function Home() {
  return (
    <main className="wrap wide">
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 40 }}>
        <strong className="serif" style={{ fontSize: '1.25rem' }}>EverDate</strong>
        <span className="pill">Private pilot</span>
      </div>

      <div className="split">
        <section>
          <div className="row" style={{ alignItems: 'flex-end', gap: 16, marginBottom: 24, flexWrap: 'nowrap' }}>
            <Mascot interactive theme="valentines" />
            <div className="speech">Psst. I'm Mallow. I hide the plans. You two just follow the clues.</div>
          </div>
          <h1>A month of dates, hidden behind clues.</h1>
          <p className="muted" style={{ fontSize: '1.15rem', maxWidth: '50ch' }}>
            You pick the nights. We plan each one from places that are open then, seal it in a riddle, and put the
            evenings on both your calendars.
          </p>
          <div className="row" style={{ margin: '28px 0 8px' }}>
            <Link className="btn" href="/start">Plan a season</Link>
            <span className="muted small">About 4 minutes. No account needed.</span>
          </div>
        </section>

        {/* A real example of what the couple receives: shows the product instead of describing it. */}
        <aside className="card stack envelope locked" aria-label="Example of a sealed date" style={{ marginTop: 32 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <p className="eyebrow" style={{ margin: 0 }}>Saturday · 10:00 AM</p>
            <span className="pill">Ready to solve</span>
          </div>
          <p className="serif" style={{ fontSize: '1.2rem', lineHeight: 1.45, margin: 0 }}>
            Somebody in a very long scarf has left footprints. They lead somewhere quiet, green and a little bit damp.
          </p>
          <div>
            <p className="eyebrow" style={{ margin: '0 0 6px' }}>The clue</p>
            <p className="rich" style={{ margin: 0 }}>{'Paws and boots leave notes behind.\nOverhead, the branches drip.\nLinger where the path bends...'}</p>
          </div>
          <div className="letters" aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <span key={i} />)}</div>
          <p className="note">Read down the first letters. The answer unlocks the plan.</p>
        </aside>
      </div>

      <section style={{ marginTop: 72, maxWidth: 640 }}>
        <p className="eyebrow">How a season works</p>
        <ol className="steps">
          {STEPS.map(([t, d]) => <li key={t}><div><h3>{t}</h3><p className="muted" style={{ margin: 0 }}>{d}</p></div></li>)}
        </ol>
        <p className="muted small" style={{ marginTop: 28 }}>
          Plan it for your partner, or let us surprise you both with free dates that need no booking.
        </p>
      </section>
    </main>
  );
}
