import Link from 'next/link';
import Mascot from '../components/Mascot';

export default function Home() {
  return (
    <main className="wrap">
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 40 }}>
        <strong style={{ fontFamily: 'var(--serif)', fontSize: '1.2rem' }}>Date Season</strong>
        <span className="pill">Private pilot</span>
      </div>
      <div className="row" style={{ alignItems: 'flex-end', gap: 20, marginBottom: 28 }}>
        <Mascot theme="valentines" />
        <div className="speech">Psst. I hide the plans. You two just follow the clues.</div>
      </div>
      <h1>A month of dates, hidden behind clues.</h1>
      <p className="muted" style={{ fontSize: '1.15rem', maxWidth: '52ch' }}>
        Tell us when you are free, how far you will go and what you love. We plan real dates from places that are open
        that night, wrap each one in a riddle, and put the evenings on both your calendars.
      </p>
      <div className="row" style={{ margin: '28px 0 48px' }}>
        <Link className="btn" href="/start">Plan a season</Link>
        <span className="muted small">About 4 minutes. No account needed for the pilot.</span>
      </div>
      <div className="grid2">
        {[
          ['Real places, checked', 'Every stop is open at that time, well reviewed and close to the next one. Shows are real, dated and in your budget.'],
          ['Surprise one, or both', 'Plan it for your partner, or let us surprise you both with free dates that need no booking.'],
          ['A riddle a date', 'Each date unlocks on the morning of, with a clue to solve. Easy, cryptic or properly hard.'],
          ['Close to home', 'Dates stay near you. One longer day trip a month at most, unless you say otherwise.'],
        ].map(([t, d]) => (
          <div className="card" key={t}><h3 style={{ fontSize: '1.1rem' }}>{t}</h3><p className="muted small" style={{ margin: 0 }}>{d}</p></div>
        ))}
      </div>
    </main>
  );
}
